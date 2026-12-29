from decimal import Decimal
from urllib.parse import urlsplit

from django.conf import settings
from rest_framework import serializers

from campaigns.models import Donation,Payment,DonationEvent,PaymentEvent


class PaymentEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentEvent
        exclude = ['payment']

class PaymentSerializer(serializers.ModelSerializer):
    events = PaymentEventSerializer(many=True, read_only=True)

    class Meta:
        model = Payment
        fields = [
            'payment_id',
            'payment_method',
            'phone_number',
            'amount',
            'app_amount',
            'aggregator_fee',
            'payment_status',
            'payment_reference',
            'events',
            'created_at',
            'updated_at',
        ]

class DonationEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = DonationEvent
        exclude = ['donation']

class DonationDetailSerializer(serializers.ModelSerializer):
    campaign_id = serializers.UUIDField(
        source='campaign.id', read_only=True, allow_null=True
    )
    donor_id = serializers.UUIDField(source='donor.id', read_only=True, allow_null=True)

    payment = PaymentSerializer(read_only=True)
    events = DonationEventSerializer(many=True, read_only=True)

    class Meta:
        model = Donation
        fields = [
            'id',
            'campaign_id',
            'donor_id',
            'donor_name',
            'amount',
            'platform_fee_amount',
            'net_amount',
            'status',
            'message',
            'payment',
            'events',
            'is_anonymous',
            'created_at',
            'updated_at',
        ]


class DonationListSerializer(serializers.ModelSerializer):
    campaign_title = serializers.CharField(
        source='campaign.title', read_only=True, allow_null=True
    )

    class Meta:
        model = Donation
        fields = [
            'id',
            'campaign_id',
            'campaign_title',
            'donor_name',
            'amount',
            'status',
            'message',
            'is_anonymous',
            'created_at',
        ]


class DonationCreateSerializer(serializers.ModelSerializer):

    payment_method = serializers.CharField()
    phone_number = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    recurring_frequency = serializers.ChoiceField(
        choices=("WEEKLY", "MONTHLY"),
        required=False,
        allow_null=True,
    )
    
    success_url = serializers.URLField()
    failure_url = serializers.URLField()
    

    class Meta:
        model = Donation
        fields = [
            'donor_name',
            'amount',
            'message',
            'is_anonymous',
            'payment_method',
            'phone_number',
            'recurring_frequency',
            'success_url',
            'failure_url',
        ]


class CommunityDonationCreateSerializer(serializers.Serializer):
    community = serializers.ChoiceField(choices=Donation.POOLED_DONATION_CHOICES)
    country_of_residence = serializers.CharField(
        min_length=2, max_length=2, required=False, allow_blank=True, default=""
    )
    group_name = serializers.CharField(
        max_length=150, required=False, allow_blank=True, default=""
    )
    donor_name = serializers.CharField(
        max_length=100, required=False, allow_blank=True, default=""
    )
    amount = serializers.DecimalField(max_digits=10, decimal_places=2)
    message = serializers.CharField(required=False, allow_blank=True, default="")
    is_anonymous = serializers.BooleanField(default=False)
    payment_method = serializers.CharField()
    phone_number = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, default=""
    )
    success_url = serializers.URLField()
    failure_url = serializers.URLField()

    def validate_country_of_residence(self, value):
        return value.strip().upper()

    def validate_success_url(self, value):
        return self._validate_return_url(value)

    def validate_failure_url(self, value):
        return self._validate_return_url(value)

    @staticmethod
    def _validate_return_url(value):
        parsed_url = urlsplit(value)
        origin = f"{parsed_url.scheme}://{parsed_url.netloc}"
        if origin not in settings.CORS_ALLOWED_ORIGINS:
            raise serializers.ValidationError(
                "The return URL must use an approved JoyFund website origin."
            )
        return value

    def validate(self, attrs):
        if attrs["community"] == Donation.INDIVIDUAL_CHANNEL:
            if attrs["amount"] < Decimal("25.00"):
                raise serializers.ValidationError(
                    {"amount": "The minimum donation is 25 XAF."}
                )
            # These details belong to Give As, not to individual donations.
            attrs["country_of_residence"] = ""
            attrs["group_name"] = ""
            return attrs
        if not attrs["country_of_residence"]:
            raise serializers.ValidationError(
                {"country_of_residence": "A country of residence is required."}
            )
        if attrs["community"] != "diaspora" and not attrs["group_name"].strip():
            raise serializers.ValidationError(
                {"group_name": "A group name is required for this community."}
            )
        return attrs


class CommunityDonationListSerializer(serializers.ModelSerializer):
    donor_name = serializers.SerializerMethodField()
    country_of_residence = serializers.SerializerMethodField()
    group_name = serializers.SerializerMethodField()

    class Meta:
        model = Donation
        fields = [
            "id",
            "donor_name",
            "net_amount",
            "created_at",
            "country_of_residence",
            "group_name",
        ]

    def get_donor_name(self, obj):
        return "Anonymous" if obj.is_anonymous else obj.donor_name

    def get_country_of_residence(self, obj):
        if obj.community != "diaspora" or obj.is_anonymous:
            return None
        return obj.country_of_residence or None

    def get_group_name(self, obj):
        if obj.community == "diaspora" or obj.is_anonymous:
            return None
        return obj.group_name.strip() or None


# class DonationCreateSerializer(serializers.Serializer):
#     donor_name = serializers.CharField(max_length=100, required=False, allow_blank=True)
#     amount = serializers.DecimalField(max_digits=10, decimal_places=2)
#     message = serializers.CharField(required=False, allow_blank=True)
#     is_anonymous = serializers.BooleanField(default=False)
#     payment_method = serializers.CharField(max_length=10)
#     phone_number = serializers.CharField(max_length=20)
#     success_url = serializers.URLField()
#     failure_url = serializers.URLField()

class PublicDonationSerializer(serializers.ModelSerializer):
    """No legacy name, contact or message is treated as consent for publication."""
    class Meta:
        model = Donation
        fields = ("net_amount", "created_at")
