from django.db import models
import uuid
from decimal import Decimal
from utils.models import BaseEvent

class Payment(models.Model):
    PAYMENT_METHODS = [
        ('MTN', 'MTN Money'),
        ('ORANGE', 'Orange Money'),
        ('BANK', 'Bank Transfer'),
        ('MOMO', 'Mobile money'),
        ('CARD', 'Card'),
    ]

    PAYMENT_STATUS = [
        ('PENDING', 'Pending'),
        ('SUCCESS', 'Success'),
        ('FAILED', 'Failed'),
    ]

    payment_id = models.UUIDField(
        primary_key=True, default=uuid.uuid4, editable=False)
    payment_method = models.CharField(max_length=10, choices=PAYMENT_METHODS)
    phone_number = models.CharField(max_length=20, blank=True)

    # WHAT USER PAID
    amount = models.DecimalField(max_digits=10, decimal_places=2)

    # WHAT AGGREGATOR SENT TO YOU
    app_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    # AGGREGATOR COMMISSION
    aggregator_fee = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )
    payment_status = models.CharField(
        max_length=20, choices=PAYMENT_STATUS, default='PENDING')

    payment_reference = models.CharField(max_length=255, blank=True, null=True)

    created_at = models.DateField(auto_now_add=True)
    updated_at = models.DateField(auto_now=True)

    def __str__(self):
        return f"{self.payment_id} - {self.amount} XAF ({self.payment_status})"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._initial_payment_status = self.payment_status

    def save(self, *args, **kwargs):
        is_new = self._state.adding

        # auto-calculate aggregator fee
        self.aggregator_fee = (
            Decimal(self.amount) - Decimal(self.app_amount)
        )

        super().save(*args, **kwargs)

        if is_new or self.payment_status != self._initial_payment_status:
            if is_new:
                notes = f"Payment status initially set to {self.payment_status}"
            else:
                notes = f"Payment status changed from {self._initial_payment_status} to {self.payment_status}"
            self.events.create(
                status=self.payment_status,
                notes=notes
            )
            self._initial_payment_status = self.payment_status


class PaymentEvent(BaseEvent):
    """
    Tracks all the payment_status changes that happen on a Payment
    """
    payment = models.ForeignKey(
        Payment, 
        on_delete=models.CASCADE, 
        related_name="events"
    )