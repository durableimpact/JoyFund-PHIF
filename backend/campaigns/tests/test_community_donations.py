from django.conf import settings
from django.test import SimpleTestCase

from campaigns.models import Donation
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
            country_of_residence="US",
            is_anonymous=False,
        )

        self.assertEqual(
            serializer.get_country_of_residence(diaspora_donation), "US"
        )
        self.assertIsNone(serializer.get_country_of_residence(anonymous_donation))
        self.assertIsNone(serializer.get_country_of_residence(corporate_donation))
        self.assertNotIn("group_name", serializer.fields)
