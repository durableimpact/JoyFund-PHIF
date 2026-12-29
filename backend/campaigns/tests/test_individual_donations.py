from payments.test_config import hosted
from uuid import uuid4
from decimal import Decimal
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.conf import settings
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from campaigns.models import Donation
from payments.models import EscrowAccount, FeeAccount, FeePolicy, FeeSplit
from payments.tasks.process_payment import process_payment_task


@override_settings(CAMPAY_ENVIRONMENT="PROD")
@hosted()
class IndividualDonationTests(TestCase):
    create_path = "/api/campaigns/community-donations/"
    receipt_path = "/api/campaigns/individual-donations/receipt/"

    def setUp(self):
        self.client = APIClient()
        self.return_url = f"{settings.CORS_ALLOWED_ORIGINS[0].rstrip('/')}/en/donate"

    def make_payload(self, **changes):
        return {
            "community": "individual",
            "amount": "1000.00",
            "is_anonymous": True,
            "idempotency_key": str(uuid4()), "payment_method": "MTN", "phone_number": "670000002",
            "success_url": self.return_url,
            "failure_url": self.return_url,
            **changes,
        }

    def start_donation(self, **changes):
        with patch(
            "payments.checkout.CamPayManager.create_payment_link",
            return_value={"link": "https://demo.campay.net/checkout", "reference": "provider-ref"},
        ) as create_link:
            response = self.client.post(
                self.create_path, self.make_payload(**changes), format="json"
            )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["payment_link"], "https://demo.campay.net/checkout")
        urls = create_link.call_args.kwargs
        success = parse_qs(urlsplit(urls["redirect_url"]).query)
        failure = parse_qs(urlsplit(urls["failure_redirect_url"]).query)
        self.assertEqual(set(success), {"receipt"})
        self.assertEqual(success, failure)
        return Donation.objects.get(), success["receipt"][0]

    def test_guest_checkout_does_not_require_account_country_or_group(self):
        donation, receipt = self.start_donation()
        self.assertIsNone(donation.donor_id)
        self.assertIsNone(donation.campaign_id)
        self.assertEqual(donation.community, Donation.INDIVIDUAL_CHANNEL)
        self.assertEqual(donation.country_of_residence, "")
        self.assertEqual(donation.group_name, "")
        self.assertTrue(donation.is_anonymous)
        self.assertEqual(self.client.get(f"/api/campaigns/donations/{donation.pk}/").status_code, 404)
        result = self.client.post(self.receipt_path, {"receipt": receipt}, format="json")
        self.assertEqual(result.data, {"status": "pending"})
        self.assertEqual(result["Cache-Control"], "no-store")

    def test_receipt_rejects_unsigned_or_tampered_references(self):
        donation, receipt = self.start_donation()
        for invalid in (str(donation.pk), receipt + "x"):
            with self.subTest(invalid=invalid):
                result = self.client.post(self.receipt_path, {"receipt": invalid}, format="json")
                self.assertEqual(result.status_code, 404)

    def test_verified_payment_preserves_existing_pool_fee_split(self):
        FeePolicy.objects.filter(is_active=True).update(is_active=False)
        FeePolicy.objects.create(
            name="Individual giving test policy",
            platform_fee_percentage=Decimal("15.00"),
            escrow_fee_percentage=Decimal("85.00"),
            is_active=True,
        )
        donation, receipt = self.start_donation(is_anonymous=False, donor_name="A donor")
        callback = {"reference": "provider-ref", "external_reference": str(donation.pk)}
        with patch(
            "payments.tasks.process_payment.CamPayManager.check_transaction_status",
            return_value={
                **callback,
                "status": "SUCCESSFUL",
                "currency": "XAF",
                "amount": "1000.00",
                "app_amount": "980.00", "operator": "MTN",
            },
        ):
            process_payment_task.run(callback)
            process_payment_task.run(callback)
        result = self.client.post(self.receipt_path, {"receipt": receipt}, format="json")
        self.assertEqual(result.data, {"status": "success"})
        self.assertEqual(EscrowAccount.get_instance().balance, Decimal("833.00"))
        self.assertEqual(FeeAccount.get_instance().balance, Decimal("147.00"))
        self.assertEqual(FeeSplit.objects.filter(transaction__donation=donation).count(), 1)
        self.assertEqual(self.client.get("/api/campaigns/community-donations/individual/summary/").status_code, 404)

    def test_verified_failure_is_not_reported_as_success(self):
        donation, receipt = self.start_donation(
            success_url=self.return_url + "?status=success"
        )
        callback = {"reference": "provider-ref", "external_reference": str(donation.pk)}
        with patch(
            "payments.tasks.process_payment.CamPayManager.check_transaction_status",
            return_value={**callback, "status": "FAILED", "amount": "1000", "currency": "XAF"},
        ):
            process_payment_task.run(callback)
        result = self.client.post(self.receipt_path, {"receipt": receipt}, format="json")
        self.assertEqual(result.data, {"status": "failed"})

    def test_existing_diaspora_checkout_still_requires_country(self):
        result = self.client.post(
            self.create_path, self.make_payload(community="diaspora"), format="json"
        )
        self.assertEqual(result.status_code, 400)
        self.assertIn("country_of_residence", result.data)
