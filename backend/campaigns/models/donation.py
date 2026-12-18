from django.db import models
import uuid
from decimal import Decimal, ROUND_HALF_UP
from utils.models import BaseEvent
from accounts.models import Donor
from payments.constants import DEFAULT_PLATFORM_FEE_PERCENTAGE
from .campaign import Campaign
from .payment import Payment


class Donation(models.Model):
    INDIVIDUAL_CHANNEL = "individual"

    COMMUNITY_CHOICES = [
        ("diaspora", "Diaspora Community"),
        ("corporate", "Corporate Group"),
        ("alumni", "Alumni Community"),
        ("muslim", "Muslim Community"),
        ("christian", "Christian Community"),
        ("family", "Family & Community"),
    ]

    POOLED_DONATION_CHOICES = COMMUNITY_CHOICES + [(INDIVIDUAL_CHANNEL, "Individual donation")]

    STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("SUCCESS", "Success"),
        ("FAILED", "Failed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    donor = models.ForeignKey(
        Donor,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="donations",
    )
    campaign = models.ForeignKey(
        Campaign,
        on_delete=models.CASCADE,
        related_name="donations",
        null=True,
        blank=True,
    )
    community = models.CharField(
        max_length=16,
        choices=POOLED_DONATION_CHOICES,
        null=True,
        blank=True,
    )
    country_of_residence = models.CharField(max_length=2, blank=True, default="")
    group_name = models.CharField(max_length=150, blank=True, default="")
    donor_name = models.CharField(
        max_length=100, blank=True, null=True, default="Anonymous"
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="PENDING")
    message = models.TextField(blank=True,null=True)  # "Congrats Junior!"

    platform_fee_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        editable=False,
        help_text="Platform operations fee calculated from the amount received using the active fee policy",
    )
    net_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        editable=False,
        help_text="Amount allocated to the campaign after payment processing and platform fees",
    )

    is_anonymous = models.BooleanField(default=False)
    payment = models.OneToOneField(
        Payment, on_delete=models.CASCADE, related_name="donation"
    )
    recurring_plan = models.ForeignKey(
        "RecurringDonation",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="donations",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["campaign"]),
            models.Index(fields=["donor"]),
            models.Index(
                fields=["community", "status"],
                name="campaigns_d_communi_84ec24_idx",
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(campaign__isnull=False, community__isnull=True)
                    | models.Q(campaign__isnull=True, community__isnull=False)
                ),
                name="donation_campaign_or_community",
            )
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._initial_status = self.status

    def save(self, *args, **kwargs):
        is_new = self._state.adding

        # Automatically calculate platform fee and net amount on save
        # Calculate fee ONLY when status becomes SUCCESS and hasn't been calculated yet
        if self.status == "SUCCESS" and self.payment and self.platform_fee_amount == 0:

            from payments.models import FeePolicy

            received_amount = self.payment.app_amount
            policy = FeePolicy.objects.filter(is_active=True).first()
            fee_pct = (
                policy.platform_fee_percentage
                if policy
                else DEFAULT_PLATFORM_FEE_PERCENTAGE
            )

            fee = (received_amount * fee_pct / Decimal("100")).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )

            self.platform_fee_amount = fee
            self.net_amount = received_amount - fee

        super().save(*args, **kwargs)

        if is_new or self.status != self._initial_status:
            if is_new:
                notes = f"Donation status initially set to {self.status}"
            else:
                notes = f"Donation status changed from {self._initial_status} to {self.status}"
            self.events.create(
                status=self.status,
                notes=notes
            )
            self._initial_status = self.status

    def __str__(self):
        destination = (
            self.campaign.title
            if self.campaign_id
            else self.get_community_display()
        )
        return f"{self.amount} XAF to {destination} by {self.donor_name}"


class DonationEvent(BaseEvent):
    """
    Tracks all the status changes that happen on a Donation
    """
    donation = models.ForeignKey(
        Donation, 
        on_delete=models.CASCADE, 
        related_name="events"
    )

