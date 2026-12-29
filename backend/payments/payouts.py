"""An outbound debit is reserved at creation. Only verified failure releases it."""

from decimal import Decimal
from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from utils.campay import CamPayManager
from .models import Disbursement, EscrowAccount, Transaction


def record(user, *, automated=False, **data):
    amount = data["amount"]
    ref = data.get("external_reference")
    if not ref or not 0 < amount < 100000000 or amount != int(amount):
        raise ValidationError(
            "Unique external reference and positive whole XAF required."
        )
    voucher = data.get("voucher")
    if (
        voucher
        and getattr(getattr(voucher, "medical_claim", None), "hospital_id", None)
        != data["hospital"].pk
    ):
        raise ValidationError("Voucher must match the hospital.")
    escrow = EscrowAccount.get_instance()
    if not EscrowAccount.objects.filter(pk=escrow.pk, balance__gte=amount).update(
        balance=F("balance") - amount
    ):
        raise ValidationError("Insufficient available escrow.")
    tx = Transaction.objects.create(
        type="DISBURSEMENT",
        direction="OUT",
        amount=amount,
        source=escrow,
        status="PENDING" if automated else "SUCCESSFUL",
        gateway_transaction_id=("withdraw:" if automated else "manual:") + ref,
        metadata={"hospital_id": str(data["hospital"].pk), "actor": str(user.pk)},
    )
    data.setdefault("disbursed_at", None if automated else timezone.now())
    return Disbursement.objects.create(
        **data,
        created_by=user,
        transaction=tx,
        status="PENDING" if automated else "COMPLETED",
    )


def reverse(item, actor, reason):
    tx = item.transaction
    if (
        not tx
        or tx.type != "DISBURSEMENT"
        or tx.direction != "OUT"
        or tx.amount != item.amount
        or tx.currency != "XAF"
        or tx.source_id != EscrowAccount.get_instance().pk
    ):
        raise ValidationError("Unmatched payout.")
    Transaction.objects.create(
        type="REVERSAL",
        direction="IN",
        amount=item.amount,
        destination_id=tx.source_id,
        gateway_transaction_id=f"reverse:{tx.pk}",
        status="SUCCESSFUL",
        metadata={"original": str(tx.pk), "actor": actor, "reason": reason},
    )
    EscrowAccount.objects.filter(pk=tx.source_id).update(
        balance=F("balance") + tx.amount
    )


def reconcile_payout(ref, reference):
    if (
        not reference
        or not settings.CAMPAY_APP_USERNAME
        or not settings.CAMPAY_APP_PASSWORD
    ):
        return
    match = dict(
        external_reference=ref,
        status="PENDING",
        transaction__gateway_transaction_id=f"withdraw:{ref}",
        transaction__status="PENDING",
        gateway_transaction_id=reference,
    )
    if not Disbursement.objects.filter(**match).exists():
        return
    manager = CamPayManager(
        settings.CAMPAY_APP_USERNAME,
        settings.CAMPAY_APP_PASSWORD,
        settings.CAMPAY_ENVIRONMENT,
    )
    result = manager.check_transaction_status(reference)
    with transaction.atomic():
        item = Disbursement.objects.select_for_update().filter(**match).first()
        if (
            not item
            or result.get("reference") != reference
            or result.get("external_reference") != ref
            or result.get("currency") != "XAF"
            or Decimal(str(result.get("amount", 0))) != item.amount
            or not settings.CAMPAY_WITHDRAW_TYPE
            or result.get("type") != settings.CAMPAY_WITHDRAW_TYPE
            or result.get("to") != item.recipient_phone
        ):
            return
        outcome = result.get("status")
        if outcome == "FAILED":
            reverse(item, "provider", "Verified withdrawal failure")
            item.status = "FAILED"
        elif outcome == "SUCCESSFUL":
            item.status = "COMPLETED"
            item.disbursed_at = timezone.now()
        else:
            return
        item.transaction.status = outcome
        item.transaction.save(update_fields=["status", "updated_at"])
        item.save(update_fields=["status", "disbursed_at", "updated_at"])
