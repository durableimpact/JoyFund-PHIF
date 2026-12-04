import unittest
from unittest.mock import Mock, patch

from utils.campay import CamPayManager, CamPayPaymentError


class CamPayManagerTests(unittest.TestCase):
    def setUp(self):
        self.manager = CamPayManager("username", "password", "PROD")
        self.manager.client.get_token = Mock(return_value={"token": "test-token"})

    @staticmethod
    def provider_response(status_code, payload, headers=None):
        response = Mock()
        response.status_code = status_code
        response.headers = headers or {"Content-Type": "application/json"}
        response.text = str(payload)
        response.json.return_value = payload
        return response

    def test_normalizes_cameroonian_phone_number(self):
        self.assertEqual(
            CamPayManager.normalize_phone_number("6 80 89 10 26"),
            "237680891026",
        )
        self.assertEqual(
            CamPayManager.normalize_phone_number("+237 680-89-10-26"),
            "237680891026",
        )

    @patch("utils.campay.requests.post")
    def test_accepts_flat_provider_link_and_logs_response(self, post):
        post.return_value = self.provider_response(
            200,
            {"link": "https://pay.example/checkout", "reference": "ref-1"},
            {"Content-Type": "application/json", "X-Provider-Trace": "trace-1"},
        )

        with self.assertLogs("utils.campay", level="INFO") as logs:
            result = self.manager.create_payment_link(
                amount="100",
                description="Test donation",
                external_reference="donation-1",
                redirect_url="https://joy-fund.com/success",
                phone="6 80 89 10 26",
            )

        self.assertEqual(result["link"], "https://pay.example/checkout")
        self.assertEqual(result["reference"], "ref-1")
        self.assertIn("status=200", logs.output[0])
        self.assertIn("X-Provider-Trace", logs.output[0])
        self.assertIn("pay.example/checkout", logs.output[0])
        self.assertEqual(post.call_args.kwargs["json"]["from"], "237680891026")

    @patch("utils.campay.requests.post")
    def test_accepts_nested_provider_link(self, post):
        post.return_value = self.provider_response(
            200,
            {"status": "SUCCESSFUL", "data": {"link": "https://pay.example/nested"}},
        )

        result = self.manager.create_payment_link(
            amount="100",
            description="Test donation",
            external_reference="donation-1",
            redirect_url="https://joy-fund.com/success",
        )

        self.assertEqual(result["link"], "https://pay.example/nested")

    @patch("utils.campay.requests.post")
    def test_rejects_http_error_before_reading_link(self, post):
        post.return_value = self.provider_response(
            401,
            {"message": "Invalid credentials"},
        )

        with self.assertRaises(CamPayPaymentError):
            self.manager.create_payment_link(
                amount="100",
                description="Test donation",
                external_reference="donation-1",
                redirect_url="https://joy-fund.com/success",
            )

    @patch("utils.campay.requests.post")
    def test_rejects_failed_provider_status_even_with_link(self, post):
        post.return_value = self.provider_response(
            200,
            {"status": "FAILED", "link": "https://pay.example/invalid"},
        )

        with self.assertRaises(CamPayPaymentError):
            self.manager.create_payment_link(
                amount="100",
                description="Test donation",
                external_reference="donation-1",
                redirect_url="https://joy-fund.com/success",
            )

    @patch("utils.campay.requests.post")
    def test_rejects_response_without_link(self, post):
        post.return_value = self.provider_response(
            200,
            {"status": "SUCCESSFUL", "reference": "ref-1"},
        )

        with self.assertRaises(CamPayPaymentError):
            self.manager.create_payment_link(
                amount="100",
                description="Test donation",
                external_reference="donation-1",
                redirect_url="https://joy-fund.com/success",
            )


if __name__ == "__main__":
    unittest.main()
