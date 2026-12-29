from payments.test_config import hosted, link
from uuid import uuid4
from datetime import timedelta
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Donor, Role, User
from campaigns.models import Campaign, Donation
from campaigns.publication import activate_paid_campaign
from payments.tasks.process_payment import process_payment_task


@override_settings(CAMPAY_ENVIRONMENT="PROD")
@hosted()
class InitialDonationGateTests(TestCase):
    def setUp(self):
        cache.clear()
        self.owner = User.objects.create_user(
            email="owner@example.test", password="test-password", first_name="Owner",
            last_name="Donor", phone_number="+237670000111", role=Role.DONOR,
        )
        Donor.objects.get_or_create(user=self.owner)
        self.client = APIClient()
        self.client.force_authenticate(self.owner)
        self.origin = settings.CORS_ALLOWED_ORIGINS[0].rstrip("/")
        for target, kwargs in [
            ("campaigns.tasks.schedule_campaign_reminders.apply_async", {}),
            ("notifications.webpush.send_push_notification_to_all_users", {}),
            ("payments.signals.notify_donation_made.delay", {}),
            ("payments.checkout.CamPayManager.create_payment_link", {
                "side_effect": link,
            }),
        ]:
            mock = patch(target, **kwargs)
            mock.start()
            self.addCleanup(mock.stop)

    def create_campaign(self, **overrides):
        details = {
            "title": "Wedding contribution", "description": "Support maternal care",
            "event_type": "WEDDING", "goal_amount": "10000.00",
            "end_date": (timezone.now() + timedelta(days=1)).isoformat(),
            "is_public": True, "is_active": True, "status": "ACTIVE",
        }
        response = self.client.post("/api/campaigns/", details | overrides, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["publication_state"], "awaiting_payment")
        self.assertEqual(response.data["initial_donation_minimum"], "1000.00")
        self.assertFalse(response.data["is_public"])
        self.assertFalse(response.data["is_active"])
        campaign = Campaign.objects.get(pk=response.data["id"])
        self.assertEqual(campaign.status, "DRAFT")
        return campaign

    def donate(self, campaign, amount="1000.00", client=None):
        return (client or self.client).post(
            f"/api/campaigns/{campaign.pk}/donate/",
            {
                "donor_name": "Owner", "amount": amount, "idempotency_key": str(uuid4()), "payment_method": "MTN", "phone_number": "670000002",
                "success_url": f"{self.origin}/en/dashboard/donor/campaigns/create?payment=submitted",
                "failure_url": f"{self.origin}/en/dashboard/donor/campaigns/create?payment=failed",
            },
            format="json",
        )

    def verify(self, donation, provider_status):
        callback = {"reference": f"payment-{donation.pk}", "external_reference": str(donation.pk)}
        with patch(
            "payments.tasks.process_payment.CamPayManager.check_transaction_status",
            return_value=callback | {
                "status": provider_status, "app_amount": str(donation.amount), "operator": "MTN", "currency": "XAF", "amount": str(donation.amount),
            },
        ):
            return process_payment_task.run(callback)

    def test_creation_is_private_and_checkout_requires_owner_and_minimum(self):
        campaign = self.create_campaign()
        endpoint = f"/api/campaigns/{campaign.pk}/"
        guest = APIClient()
        self.assertEqual(guest.get(endpoint).status_code, 404)
        self.assertEqual(self.donate(campaign, client=guest).status_code, 404)
        self.assertEqual(self.donate(campaign, amount="999.00").status_code, 400)
        self.assertEqual(self.client.patch(endpoint, {"is_public": True}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(endpoint, {"status": "ACTIVE"}, format="json").status_code, 400)
        self.assertFalse(Donation.objects.filter(campaign=campaign).exists())

    def test_pending_and_failed_payment_do_not_publish_then_verified_payment_does(self):
        campaign = self.create_campaign()
        endpoint = f"/api/campaigns/{campaign.pk}/"
        self.assertEqual(self.donate(campaign).status_code, 201)
        response = self.donate(campaign)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data["code"], "initial_donation_pending")
        self.assertEqual(self.client.get(endpoint).data["initial_donation_status"], "PENDING")
        donation = Donation.objects.get(campaign=campaign)
        self.assertEqual(APIClient().get(f"/api/campaigns/donations/{donation.pk}/").status_code, 404)
        result = self.verify(donation, "FAILED")
        self.assertEqual(result.get("payment_status"), "FAILED", result)
        response = self.client.get(endpoint)
        self.assertEqual(response.data["initial_donation_status"], "FAILED")
        self.assertTrue(response.data["initial_donation_retry_allowed"])
        self.assertFalse(response.data["is_public"])
        self.assertEqual(self.donate(campaign).status_code, 201)
        result = self.verify(campaign.donations.get(status="PENDING"), "SUCCESSFUL")
        self.assertEqual(result.get("payment_status"), "SUCCESS", result)
        response = self.client.get(endpoint)
        self.assertEqual(response.data["initial_donation_status"], "SUCCESS")
        self.assertEqual(response.data["publication_state"], "published")
        self.assertTrue(response.data["is_public"])
        self.assertEqual(APIClient().get(endpoint).status_code, 200)

    def test_specific_beneficiary_stays_private_until_review_after_payment(self):
        campaign = self.create_campaign(
            supports_specific_person=True, beneficiary_name="Test Person",
            beneficiary_contact="+237670001231",
        )
        self.assertEqual(self.donate(campaign).status_code, 201)
        result = self.verify(campaign.donations.get(), "SUCCESSFUL")
        self.assertEqual(result.get("payment_status"), "SUCCESS", result)
        campaign.refresh_from_db()
        self.assertEqual(campaign.publication_state, "awaiting_review")
        self.assertFalse(campaign.is_public)
        with transaction.atomic():
            campaign = Campaign.objects.select_for_update().get(pk=campaign.pk)
            campaign.verification_status = Campaign.VerificationStatus.VERIFIED
            campaign.save(update_fields=["verification_status"])
            activate_paid_campaign(campaign)
        self.assertEqual(campaign.publication_state, "published")

    def test_payment_preserves_private_visibility_choice(self):
        campaign = self.create_campaign(is_public=False)
        self.assertEqual(self.donate(campaign).status_code, 201)
        result = self.verify(campaign.donations.get(), "SUCCESSFUL")
        self.assertEqual(result.get("payment_status"), "SUCCESS", result)
        campaign.refresh_from_db()
        self.assertTrue(campaign.is_active)
        self.assertFalse(campaign.is_public)
        self.assertEqual(campaign.publication_state, "private")
