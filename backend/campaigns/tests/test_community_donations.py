from unittest.mock import patch

from django.conf import settings
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient

from campaigns.models import Donation, Payment
from campaigns.serializers import (
    CommunityDonationCreateSerializer,
    CommunityDonationListSerializer,
)


class CommunityDonationCreateSerializerTests(SimpleTestCase):
    def make_payload(self, **overrides):
        origin = settings.CORS_ALLOWED_ORIGINS[0]
        payload = {
            "community": "diaspora",
            "country_of_residence": "US",
            "donor_name": "A donor",
            "amount": "1000.00",
            "is_anonymous": False,
            "payment_method": "BANK",
            "success_url": f"{origin}/give-as/diaspora/donate?status=success",
            "failure_url": f"{origin}/give-as/diaspora/donate?status=failed",
        }
        payload.update(overrides)
        return payload

    def test_diaspora_donation_does_not_require_a_group_name(self):
        serializer = CommunityDonationCreateSerializer(data=self.make_payload())

        self.assertTrue(serializer.is_valid(), serializer.errors)
        self.assertEqual(serializer.validated_data["country_of_residence"], "US")

    def test_group_communities_require_a_group_name(self):
        serializer = CommunityDonationCreateSerializer(
            data=self.make_payload(community="corporate")
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn("group_name", serializer.errors)

    def test_anonymous_donation_does_not_require_a_donor_name(self):
        payload = self.make_payload(is_anonymous=True)
        payload.pop("donor_name")
        serializer = CommunityDonationCreateSerializer(data=payload)

        self.assertTrue(serializer.is_valid(), serializer.errors)

    def test_redirect_must_use_an_approved_website_origin(self):
        serializer = CommunityDonationCreateSerializer(
            data=self.make_payload(
                success_url="https://attacker.example/return"
            )
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn("success_url", serializer.errors)

    def test_public_country_is_only_shown_for_non_anonymous_diaspora_donors(self):
        serializer = CommunityDonationListSerializer()
        diaspora_donation = Donation(
            community="diaspora",
            country_of_residence="US",
            is_anonymous=False,
        )
        anonymous_donation = Donation(
            community="diaspora",
            country_of_residence="US",
            is_anonymous=True,
        )
        corporate_donation = Donation(
            community="corporate",
            group_name="JoyFund Partner",
            country_of_residence="US",
            is_anonymous=False,
        )
        anonymous_corporate_donation = Donation(
            community="corporate",
            group_name="Private Organisation",
            is_anonymous=True,
        )

        self.assertEqual(
            serializer.get_country_of_residence(diaspora_donation), "US"
        )
        self.assertIsNone(serializer.get_country_of_residence(anonymous_donation))
        self.assertIsNone(serializer.get_country_of_residence(corporate_donation))
        self.assertIsNone(serializer.get_group_name(diaspora_donation))
        self.assertEqual(
            serializer.get_group_name(corporate_donation), "JoyFund Partner"
        )
        self.assertIsNone(serializer.get_group_name(anonymous_corporate_donation))
        self.assertIn("group_name", serializer.fields)


@override_settings(CAMPAY_ENVIRONMENT="PROD")
class CommunityDonationAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.origin = settings.CORS_ALLOWED_ORIGINS[0].rstrip("/")

    def make_payload(self, **overrides):
        payload = {
            "community": "diaspora",
            "country_of_residence": "US",
            "donor_name": "A donor",
            "amount": "1000.00",
            "is_anonymous": False,
            "payment_method": "BANK",
            "success_url": f"{self.origin}/en/give-as/diaspora/donate?status=success",
            "failure_url": f"{self.origin}/en/give-as/diaspora/donate?status=failed",
        }
        payload.update(overrides)
        return payload

    @patch(
        "campaigns.views.donation.CamPayManager.create_payment_link",
        return_value={"link": "https://payments.example/checkout"},
    )
    def test_create_stores_a_donation_without_a_campaign(self, _create_link):
        response = self.client.post(
            "/api/campaigns/community-donations/",
            self.make_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.data["payment_link"], "https://payments.example/checkout"
        )
        donation = Donation.objects.get()
        self.assertIsNone(donation.campaign_id)
        self.assertEqual(donation.community, "diaspora")
        self.assertEqual(donation.country_of_residence, "US")

    def test_summary_shows_country_only_for_named_diaspora_donors(self):
        for donor_name, is_anonymous in [
            ("Diaspora donor", False),
            ("Anonymous", True),
        ]:
            payment = Payment.objects.create(
                payment_method="BANK",
                amount="1000.00",
                app_amount="1000.00",
            )
            donation = Donation.objects.create(
                campaign=None,
                community="diaspora",
                country_of_residence="US",
                donor_name=donor_name,
                amount="1000.00",
                net_amount="950.00",
                is_anonymous=is_anonymous,
                payment=payment,
            )
            Donation.objects.filter(pk=donation.pk).update(status="SUCCESS")

        response = self.client.get(
            "/api/campaigns/community-donations/diaspora/summary/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["donation_count"], 2)
        donations_by_name = {
            donation["donor_name"]: donation
            for donation in response.data["recent_donations"]
        }
        self.assertEqual(
            donations_by_name["Diaspora donor"]["country_of_residence"], "US"
        )
        self.assertIsNone(
            donations_by_name["Anonymous"]["country_of_residence"]
        )

    def test_summary_includes_group_name_for_non_anonymous_group_donors(self):
        for group_name, donor_name, is_anonymous in [
            ("Class of 2010", "An alumni donor", False),
            ("Private alumni group", "Anonymous", True),
        ]:
            payment = Payment.objects.create(
                payment_method="BANK",
                amount="1000.00",
                app_amount="1000.00",
            )
            donation = Donation.objects.create(
                campaign=None,
                community="alumni",
                group_name=group_name,
                donor_name=donor_name,
                amount="1000.00",
                net_amount="950.00",
                is_anonymous=is_anonymous,
                payment=payment,
            )
            Donation.objects.filter(pk=donation.pk).update(status="SUCCESS")

        response = self.client.get(
            "/api/campaigns/community-donations/alumni/summary/"
        )

        self.assertEqual(response.status_code, 200)
        donations_by_name = {
            donation["donor_name"]: donation
            for donation in response.data["recent_donations"]
        }
        self.assertEqual(
            donations_by_name["An alumni donor"]["group_name"], "Class of 2010"
        )
        self.assertIsNone(donations_by_name["Anonymous"]["group_name"])
