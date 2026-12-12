from decimal import Decimal
from unittest.mock import Mock, patch

from django.test import SimpleTestCase

from payments.tasks.process_payment import _validate_campay_transaction
from utils.campay import CamPayManager


class CamPayTransactionVerificationTests(SimpleTestCase):
    def setUp(self):
        self.webhook_data = {
            "reference": "campay-reference",
            "external_reference": "donation-id",
            "status": "FAILED",
            "amount": "1000.00",
            "app_amount": "1000.00",
        }
        self.provider_data = {
            "reference": "campay-reference",
            "external_reference": "donation-id",
            "status": "SUCCESSFUL",
            "amount": "1000.00",
            "app_amount": "975.00",
            "currency": "XAF",
            "operator": "MTN",
        }

    def test_uses_provider_verified_status_and_received_amount(self):
        result = _validate_campay_transaction(
            self.webhook_data,
            self.provider_data,
            Decimal("1000.00"),
        )

        self.assertEqual(result["status"], "SUCCESSFUL")
        self.assertEqual(result["app_amount"], Decimal("975.00"))

    def test_ignores_unverified_callback_received_amount(self):
        provider_data = {key: value for key, value in self.provider_data.items()}
        provider_data.pop("app_amount")

        result = _validate_campay_transaction(
            self.webhook_data,
            provider_data,
            Decimal("1000.00"),
        )

        self.assertEqual(result["app_amount"], Decimal("1000.00"))

    def test_rejects_mismatched_identity_amount_and_currency(self):
        invalid_responses = [
            {"reference": "different-reference"},
            {"external_reference": "different-donation"},
            {"amount": "1001.00"},
            {"currency": "USD"},
        ]

        for override in invalid_responses:
            with self.subTest(override=override):
                provider_data = {**self.provider_data, **override}
                with self.assertRaises(ValueError):
                    _validate_campay_transaction(
                        self.webhook_data,
                        provider_data,
                        Decimal("1000.00"),
                    )

    def test_leaves_nonfinal_provider_status_pending(self):
        provider_data = {**self.provider_data, "status": "PENDING"}

        result = _validate_campay_transaction(
            self.webhook_data,
            provider_data,
            Decimal("1000.00"),
        )

        self.assertEqual(result["status"], "PENDING")

    @patch("utils.campay.requests.get")
    @patch("utils.campay.requests.post")
    def test_status_lookup_uses_tls_and_disables_redirects(self, post, get):
        token_response = Mock(status_code=200)
        token_response.json.return_value = {"token": "access-token"}
        transaction_response = Mock(status_code=200)
        transaction_response.json.return_value = self.provider_data
        post.return_value = token_response
        get.return_value = transaction_response

        manager = CamPayManager("username", "password", "PROD")
        result = manager.check_transaction_status("campay-reference")

        self.assertEqual(result, self.provider_data)
        self.assertTrue(post.call_args.kwargs["verify"])
        self.assertFalse(post.call_args.kwargs["allow_redirects"])
        self.assertTrue(get.call_args.kwargs["verify"])
        self.assertFalse(get.call_args.kwargs["allow_redirects"])
