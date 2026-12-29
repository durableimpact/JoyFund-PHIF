from django.test import override_settings


def hosted():
    return override_settings(
        SECRET_KEY="isolated-test-secret-not-for-production-123",
        FRONTEND_URL="https://joy.example",
        CAMPAY_ENVIRONMENT="PROD",
        CAMPAY_MAX_XAF=100000,
        CAMPAY_CHECKOUT_ORIGIN="https://demo.campay.net",
        CAMPAY_APP_USERNAME="test",
        CAMPAY_APP_PASSWORD="test",
    )


def link(**kwargs):
    return {
        "reference": "payment-" + kwargs["external_reference"],
        "link": "https://demo.campay.net/checkout",
    }
