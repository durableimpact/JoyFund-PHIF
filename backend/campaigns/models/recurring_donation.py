import uuid

from django.db import models
from django.utils import timezone

from accounts.models import Donor


class RecurringDonation(models.Model):
    class Frequency(models.TextChoices):
        WEEKLY = "WEEKLY", "Weekly"
        MONTHLY = "MONTHLY", "Monthly"

    class Status(models.TextChoices):
        PENDING_INITIAL_PAYMENT = "PENDING_INITIAL_PAYMENT", "Pending initial payment"
        PENDING_ACCOUNT = "PENDING_ACCOUNT", "Pending account"
        ACTIVE = "ACTIVE", "Active"
        PROMPT_PENDING = "PROMPT_PENDING", "Payment prompt pending"
        FAILED = "FAILED", "Failed"
        CANCELLED = "CANCELLED", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    donor = models.ForeignKey(
        Donor,
        on_delete=models.PROTECT,
        related_name="recurring_donations",
        null=True,
        blank=True,
    )
    campaign = models.ForeignKey(
        "Campaign", on_delete=models.PROTECT, related_name="recurring_donations"
    )
    initial_donation = models.OneToOneField(
        "Donation",
        on_delete=models.PROTECT,
        related_name="recurring_commitment",
    )
    pending_donation = models.ForeignKey(
        "Donation",
        on_delete=models.SET_NULL,
        related_name="pending_recurring_plans",
        null=True,
        blank=True,
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    frequency = models.CharField(max_length=8, choices=Frequency.choices)
    status = models.CharField(
        max_length=32,
        choices=Status.choices,
        default=Status.PENDING_INITIAL_PAYMENT,
    )
    first_payment_at = models.DateTimeField(null=True, blank=True)
    next_payment_at = models.DateTimeField(null=True, blank=True)
    next_occurrence = models.PositiveIntegerField(default=1)
    resume_token_hash = models.CharField(max_length=64, blank=True, default="")
    resume_token_expires_at = models.DateTimeField(null=True, blank=True)
    reminder_sent_for = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(
                fields=["status", "next_payment_at"],
                name="camp_rec_status_next_idx",
            ),
        ]

    def activate_after_account_claim(self):
        if (
            self.status != self.Status.PENDING_ACCOUNT
            or not self.donor_id
            or not self.first_payment_at
        ):
            raise ValueError("A paid initial donation and donor account are required.")

        from campaigns.recurrence import next_occurrence_after

        now = timezone.now()
        self.next_payment_at, self.next_occurrence = next_occurrence_after(
            self.first_payment_at, self.frequency, now
        )
        self.status = self.Status.ACTIVE
        self.resume_token_hash = ""
        self.resume_token_expires_at = None

