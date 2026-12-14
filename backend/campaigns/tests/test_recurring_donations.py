import uuid
from datetime import datetime, timedelta, timezone as datetime_timezone
from unittest.mock import patch

from django.conf import settings
from django.db import transaction
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Donor, User
from campaigns.models import Campaign, Donation, Payment, RecurringDonation
from campaigns.recurrence import (
    create_cancellation_token,
    hash_token,
    next_occurrence_after,
    occurrence_at,
    process_recurring_payment_result,
)
from campaigns.recurring_tasks import _initiate_due_payment_prompt

SHARE_A_DRINK_CAMPAIGN_ID = "3f3c61c4-0fdc-48a5-868e-625fdde422a7"


class RecurringDonationDateTests(TestCase):
    def test_weekly_occurrence_is_anchored_to_initial_payment(self):
        first_payment = datetime(2026, 12, 14, 11, 0, tzinfo=datetime_timezone.utc)

        self.assertEqual(
            occurrence_at(first_payment, RecurringDonation.Frequency.WEEKLY, 1),
            datetime(2026, 12, 21, 11, 0, tzinfo=datetime_timezone.utc),
        )

    def test_monthly_occurrences_preserve_end_of_month_anchor(self):
        first_payment = datetime(2026, 1, 31, 11, 0, tzinfo=datetime_timezone.utc)

        self.assertEqual(
            occurrence_at(first_payment, RecurringDonation.Frequency.MONTHLY, 1),
            datetime(2026, 2, 28, 11, 0, tzinfo=datetime_timezone.utc),
        )
        self.assertEqual(
            occurrence_at(first_payment, RecurringDonation.Frequency.MONTHLY, 2),
            datetime(2026, 3, 31, 11, 0, tzinfo=datetime_timezone.utc),
        )

    def test_late_account_claim_skips_elapsed_occurrences_without_changing_anchor(self):
        first_payment = datetime(2026, 1, 31, 11, 0, tzinfo=datetime_timezone.utc)

        next_due, occurrence = next_occurrence_after(
            first_payment,
            RecurringDonation.Frequency.MONTHLY,
            datetime(2026, 3, 1, 11, 0, tzinfo=datetime_timezone.utc),
        )

        self.assertEqual(occurrence, 2)
        self.assertEqual(
            next_due,
            datetime(2026, 3, 31, 11, 0, tzinfo=datetime_timezone.utc),
        )


@override_settings(CAMPAY_ENVIRONMENT="PROD")
class RecurringDonationAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.campaign = Campaign.objects.create(
            id=uuid.UUID(SHARE_A_DRINK_CAMPAIGN_ID),
            donor=self.make_donor("organizer@example.com", "+237670000001"),
            title="Share a Drink",
            slug="share-a-drink-recurring-test",
            description="Test campaign",
            event_type=Campaign.EventType.BIRTHDAY,
            goal_amount="100000.00",
            end_date=timezone.now() + timedelta(days=30),
            is_public=True,
        )
        self.origin = settings.CORS_ALLOWED_ORIGINS[0].rstrip("/")

    @staticmethod
    def make_donor(email, phone):
        user = User.objects.create_user(
            email=email,
            password="test-password",
            first_name="Test",
            last_name="Donor",
            phone_number=phone,
        )
        return Donor.objects.create(user=user)

    def make_payload(self, **overrides):
        payload = {
            "donor_name": "Guest Donor",
            "amount": "5000.00",
            "message": "",
            "is_anonymous": False,
            "payment_method": "MTN",
            "phone_number": "670000002",
            "recurring_frequency": "MONTHLY",
            "success_url": (
                f"{self.origin}/en/campaign/{self.campaign.pk}/donate/?status=success"
            ),
            "failure_url": (
                f"{self.origin}/en/campaign/{self.campaign.pk}/donate/?status=failed"
            ),
        }
        payload.update(overrides)
        return payload

    @patch(
        "campaigns.views.donation._start_campay_payment",
        return_value="https://payments.example/checkout",
    )
    def test_guest_recurring_checkout_returns_resume_token(self, _start_payment):
        response = self.client.post(
            f"/api/campaigns/{self.campaign.pk}/donate/",
            self.make_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data["recurring_resume_token"])
        donation = Donation.objects.get()
        plan = RecurringDonation.objects.get(initial_donation=donation)
        self.assertEqual(plan.status, RecurringDonation.Status.PENDING_INITIAL_PAYMENT)
        self.assertEqual(plan.frequency, RecurringDonation.Frequency.MONTHLY)
        self.assertNotEqual(
            plan.resume_token_hash,
            response.data["recurring_resume_token"],
        )
        self.assertEqual(
            plan.resume_token_hash,
            hash_token(response.data["recurring_resume_token"]),
        )

    @patch(
        "campaigns.views.donation._start_campay_payment",
        return_value="https://payments.example/checkout",
    )
    def test_recurring_checkout_rejects_bank_transfer(self, _start_payment):
        response = self.client.post(
            f"/api/campaigns/{self.campaign.pk}/donate/",
            self.make_payload(payment_method="BANK", phone_number=""),
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(RecurringDonation.objects.exists())

    def test_claim_requires_a_verified_initial_payment(self):
        donor = self.make_donor("claimant@example.com", "+237670000003")
        payment = Payment.objects.create(
            payment_method="MTN",
            phone_number="237670000002",
            amount="5000.00",
            app_amount="5000.00",
        )
        donation = Donation.objects.create(
            donor=None,
            campaign=self.campaign,
            donor_name="Guest",
            amount="5000.00",
            payment=payment,
        )
        token = "claim-test-token"
        plan = RecurringDonation.objects.create(
            campaign=self.campaign,
            initial_donation=donation,
            amount="5000.00",
            frequency=RecurringDonation.Frequency.WEEKLY,
            status=RecurringDonation.Status.PENDING_ACCOUNT,
            first_payment_at=timezone.now(),
            resume_token_hash=hash_token(token),
            resume_token_expires_at=timezone.now() + timedelta(days=14),
        )
        donation.recurring_plan = plan
        donation.save(update_fields=["recurring_plan", "updated_at"])
        self.client.force_authenticate(user=donor.user)

        response = self.client.post(
            "/api/campaigns/recurring-donations/claim/",
            {"resume_token": token},
            format="json",
        )

        self.assertEqual(response.status_code, 409)
        plan.refresh_from_db()
        self.assertEqual(plan.status, RecurringDonation.Status.PENDING_ACCOUNT)

    def test_claim_links_a_confirmed_guest_donation_to_the_donor(self):
        donor = self.make_donor("verified-claimant@example.com", "+237670000005")
        payment = Payment.objects.create(
            payment_method="MTN",
            phone_number="237670000002",
            amount="5000.00",
            app_amount="5000.00",
            payment_status="SUCCESS",
        )
        donation = Donation.objects.create(
            donor=None,
            campaign=self.campaign,
            donor_name="Guest",
            amount="5000.00",
            status="SUCCESS",
            payment=payment,
        )
        token = "verified-claim-test-token"
        plan = RecurringDonation.objects.create(
            campaign=self.campaign,
            initial_donation=donation,
            amount="5000.00",
            frequency=RecurringDonation.Frequency.WEEKLY,
            status=RecurringDonation.Status.PENDING_ACCOUNT,
            first_payment_at=timezone.now(),
            resume_token_hash=hash_token(token),
            resume_token_expires_at=timezone.now() + timedelta(days=14),
        )
        donation.recurring_plan = plan
        donation.save(update_fields=["recurring_plan", "updated_at"])
        self.client.force_authenticate(user=donor.user)

        response = self.client.post(
            "/api/campaigns/recurring-donations/claim/",
            {"resume_token": token},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        plan.refresh_from_db()
        donation.refresh_from_db()
        self.assertEqual(plan.status, RecurringDonation.Status.ACTIVE)
        self.assertEqual(plan.donor_id, donor.pk)
        self.assertEqual(donation.donor_id, donor.pk)
        self.assertGreater(plan.next_payment_at, timezone.now())

    def test_signed_cancellation_stops_future_scheduled_prompts(self):
        donor = self.make_donor("cancel@example.com", "+237670000004")
        payment = Payment.objects.create(
            payment_method="MTN",
            phone_number="237670000002",
            amount="5000.00",
            app_amount="5000.00",
        )
        donation = Donation.objects.create(
            donor=donor,
            campaign=self.campaign,
            donor_name="Test Donor",
            amount="5000.00",
            payment=payment,
        )
        plan = RecurringDonation.objects.create(
            donor=donor,
            campaign=self.campaign,
            initial_donation=donation,
            amount="5000.00",
            frequency=RecurringDonation.Frequency.WEEKLY,
            status=RecurringDonation.Status.ACTIVE,
            first_payment_at=timezone.now(),
            next_payment_at=timezone.now() + timedelta(days=7),
        )
        donation.recurring_plan = plan
        donation.save(update_fields=["recurring_plan", "updated_at"])

        response = self.client.post(
            "/api/campaigns/recurring-donations/cancel/",
            {"token": create_cancellation_token(plan.pk)},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        plan.refresh_from_db()
        self.assertEqual(plan.status, RecurringDonation.Status.CANCELLED)
        self.assertIsNone(plan.next_payment_at)

    @patch(
        "campaigns.recurring_tasks.CamPayManager.collect_payment",
        return_value={"reference": "recurring-prompt-reference", "status": "PENDING"},
    )
    def test_due_occurrence_initiates_one_mobile_money_prompt(self, collect_payment):
        donor = self.make_donor("scheduled@example.com", "+237670000006")
        initial_payment = Payment.objects.create(
            payment_method="MTN",
            phone_number="237670000002",
            amount="5000.00",
            app_amount="5000.00",
            payment_status="SUCCESS",
        )
        initial_donation = Donation.objects.create(
            donor=donor,
            campaign=self.campaign,
            donor_name="Test Donor",
            amount="5000.00",
            status="SUCCESS",
            payment=initial_payment,
        )
        plan = RecurringDonation.objects.create(
            donor=donor,
            campaign=self.campaign,
            initial_donation=initial_donation,
            amount="5000.00",
            frequency=RecurringDonation.Frequency.WEEKLY,
            status=RecurringDonation.Status.ACTIVE,
            first_payment_at=timezone.now() - timedelta(days=8),
            next_payment_at=timezone.now() - timedelta(minutes=1),
        )
        initial_donation.recurring_plan = plan
        initial_donation.save(update_fields=["recurring_plan", "updated_at"])

        _initiate_due_payment_prompt(plan.pk, timezone.now())

        plan.refresh_from_db()
        recurring_donation = Donation.objects.get(recurring_plan=plan, status="PENDING")
        self.assertEqual(plan.status, RecurringDonation.Status.PROMPT_PENDING)
        self.assertEqual(plan.pending_donation_id, recurring_donation.pk)
        self.assertEqual(
            recurring_donation.payment.payment_reference,
            "recurring-prompt-reference",
        )
        collect_payment.assert_called_once()

        anchor = plan.first_payment_at
        recurring_donation.status = "SUCCESS"
        recurring_donation.save(update_fields=["status", "updated_at"])
        with transaction.atomic():
            process_recurring_payment_result(recurring_donation, successful=True)

        plan.refresh_from_db()
        self.assertEqual(plan.status, RecurringDonation.Status.ACTIVE)
        self.assertEqual(plan.next_occurrence, 2)
        self.assertEqual(
            plan.next_payment_at,
            occurrence_at(anchor, RecurringDonation.Frequency.WEEKLY, 2),
        )
