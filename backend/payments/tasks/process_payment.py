import logging
from decimal import Decimal, InvalidOperation

from celery import shared_task
from celery.exceptions import Retry
from django.conf import settings
from django.db import transaction
from requests.exceptions import RequestException

from campaigns.models import Donation
from payments.models import CollectionAttempt, Disbursement, FeePolicy
from utils.campay import CamPayManager, CamPayPaymentError

logger = logging.getLogger(__name__)


def _decimal_value(value, field_name):
    try:
        result = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise ValueError(f"CamPay returned an invalid {field_name}.") from exc
    if not result.is_finite():
        raise ValueError(f"CamPay returned an invalid {field_name}.")
    return result


def _validate_campay_transaction(webhook_data, transaction_data, expected_amount):
    callback_reference = webhook_data.get("reference")
    callback_external_reference = webhook_data.get("external_reference")
    reference = transaction_data.get("reference")
    external_reference = transaction_data.get("external_reference")

    if not all(
        isinstance(value, str) and value.strip()
        for value in (
            callback_reference,
            callback_external_reference,
            reference,
            external_reference,
        )
    ):
        raise ValueError("CamPay transaction references are missing.")
    if callback_reference != reference:
        raise ValueError("CamPay transaction reference does not match the callback.")
    if callback_external_reference != external_reference:
        raise ValueError("CamPay donation reference does not match the callback.")

    operator = transaction_data.get("operator", "")
    if not isinstance(operator, str):
        operator = ""
    operator = operator.upper()

    provider_status = str(transaction_data.get("status", "")).upper()
    if provider_status not in {"SUCCESSFUL", "FAILED"}:
        return {
            "status": "PENDING",
            "reference": reference,
            "external_reference": external_reference,
            "operator": operator,
        }

    currency = transaction_data.get("currency")
    if not isinstance(currency, str) or currency.strip().upper() != "XAF":
        raise ValueError("CamPay transaction currency is not XAF.")

    amount = _decimal_value(transaction_data.get("amount"), "amount")
    if amount <= 0 or amount != expected_amount:
        raise ValueError("CamPay transaction amount does not match the donation.")

    callback_amount = webhook_data.get("amount")
    if callback_amount is not None:
        if _decimal_value(callback_amount, "callback amount") != amount:
            raise ValueError("Callback amount does not match CamPay's verified amount.")

    if provider_status == "FAILED":
        return {
            "status": provider_status,
            "reference": reference,
            "external_reference": external_reference,
            "operator": operator,
        }

    app_amount = _decimal_value(
        transaction_data.get("app_amount"),
        "received amount",
    )
    if (
        app_amount <= 0
        or app_amount > amount
        or app_amount != app_amount.quantize(Decimal(".01"))
    ):
        raise ValueError("CamPay returned an invalid received amount.")

    return {
        "status": provider_status,
        "reference": reference,
        "external_reference": external_reference,
        "amount": amount,
        "app_amount": app_amount,
        "operator": operator,
    }


@shared_task(bind=True, max_retries=5, default_retry_delay=60)
def process_payment_task(self, webhook_data: dict):
    """
    Verify and process a CamPay notification asynchronously for donations.
    """
    try:
        callback_external_reference = webhook_data.get("external_reference")
        campay_reference = webhook_data.get("reference")
        if not callback_external_reference or not campay_reference:
            return {
                "status": "error",
                "message": "CamPay transaction references are required.",
            }

        try:
            donation = Donation.objects.select_related("payment").get(
                id=callback_external_reference
            )
        except (Donation.DoesNotExist, ValueError):
            return {
                "status": "error",
                "message": f"Donation not found: {callback_external_reference}",
            }
        if (
            CollectionAttempt.objects.filter(
                donation=donation, provider="STRIPE"
            ).exists()
            or donation.payment.payment_status == "SUCCESS"
            or donation.payment.payment_reference not in (None, "", campay_reference)
        ):
            return {"status": "ignored"}
        expected_amount = donation.payment.amount

        campay = CamPayManager(
            app_username=settings.CAMPAY_APP_USERNAME,
            app_password=settings.CAMPAY_APP_PASSWORD,
            environment=settings.CAMPAY_ENVIRONMENT,
        )
        try:
            provider_data = campay.check_transaction_status(campay_reference)
        except RequestException as exc:
            logger.warning(
                "CamPay verification request failed for donation %s",
                callback_external_reference,
            )
            raise self.retry(exc=exc)
        except CamPayPaymentError as exc:
            logger.error(
                "CamPay could not verify donation %s: %s",
                callback_external_reference,
                exc,
            )
            return {"status": "error", "message": "CamPay verification failed."}

        try:
            verified = _validate_campay_transaction(
                webhook_data,
                provider_data,
                expected_amount,
            )
        except ValueError as exc:
            review(callback_external_reference)
            logger.warning(
                "Rejected unverified CamPay notification for donation %s: %s",
                callback_external_reference,
                exc,
            )
            return {"status": "error", "message": str(exc)}

        if verified["status"] == "PENDING":
            return {
                "status": "pending",
                "message": "CamPay has not finalized this transaction.",
            }

        return settle(verified, expected_amount)
    except Retry:
        raise
    except Exception:
        logger.warning("Payment verification requires reconciliation")
        return {"status": "error"}


def review(pk):
    CollectionAttempt.objects.filter(donation_id=pk, donation__status="PENDING").update(
        state="REVIEW", link=""
    )


@shared_task
def verify_card(pk, reference):
    from payments.stripe_checkout import verify

    item = CollectionAttempt.objects.filter(
        provider="STRIPE",
        donation_id=pk,
        donation__status="PENDING",
        donation__payment__payment_reference=reference,
    ).first()
    if not item or not settings.STRIPE_SECRET_KEY:
        return
    try:
        verified = verify(reference, pk, item.donation.amount)
        if verified["status"] == "SUCCESSFUL":
            settle(verified, item.donation.amount)
    except ValueError:
        review(pk)
    except Exception:
        logger.warning("Card verification deferred for donation %s", pk)


def settle(verified, expected_amount):
    with transaction.atomic():
        try:
            donation = (
                Donation.objects.select_related("payment")
                .select_for_update()
                .get(id=verified["external_reference"])
            )
        except (Donation.DoesNotExist, ValueError):
            return {
                "status": "error",
                "message": "Donation not found.",
            }

        payment = donation.payment
        if (
            payment.payment_reference
            and payment.payment_reference != verified["reference"]
        ):
            return {
                "status": "error",
                "message": "CamPay reference does not match the donation payment.",
            }
        if payment.payment_status == "FAILED" and verified["status"] == "FAILED":
            return {"status": "ignored"}
        if payment.payment_status == "SUCCESS":
            return {"status": "success", "message": "Payment already processed"}

        if payment.amount != expected_amount:
            return {
                "status": "error",
                "message": "Donation amount changed during CamPay verification.",
            }

        if donation.amount != expected_amount:
            review(donation.pk)
            return {"status": "review"}
        if verified["status"] == "SUCCESSFUL":
            if payment.payment_method == "MOMO" and verified["operator"] not in {
                "MTN",
                "ORANGE",
            }:
                review(donation.pk)
                return {"status": "review"}
            policies = list(
                FeePolicy.objects.select_for_update().filter(is_active=True)
            )
            if (
                len(policies) != 1
                or not 0 <= policies[0].platform_fee_percentage <= 100
                or policies[0].platform_fee_percentage
                + policies[0].escrow_fee_percentage
                != 100
            ):
                review(donation.pk)
                return {"status": "review"}
            donation._settlement_policy = policies[0]
        payment.payment_reference = verified["reference"]
        if verified["operator"] in {"MTN", "ORANGE"}:
            payment.payment_method = verified["operator"]

        if verified["status"] == "SUCCESSFUL":
            payment.amount = verified["amount"]
            payment.app_amount = verified["app_amount"]
            payment.aggregator_fee = payment.amount - payment.app_amount
            payment.payment_status = "SUCCESS"
            donation.status = "SUCCESS"
        else:
            payment.payment_status = "FAILED"
            donation.status = "FAILED"

        payment.save()
        donation.save()
        CollectionAttempt.objects.filter(donation=donation).update(
            link="", state=verified["status"]
        )
        if verified["status"] == "SUCCESSFUL":
            from campaigns.publication import record_verified_initial_donation

            record_verified_initial_donation(donation, verified["amount"])
        from campaigns.recurrence import process_recurring_payment_result

        process_recurring_payment_result(
            donation,
            successful=verified["status"] == "SUCCESSFUL",
        )

        return {
            "status": "success",
            "donation_id": str(donation.id),
            "payment_status": payment.payment_status,
            "gross_amount": str(payment.amount),
            "received_amount": str(payment.app_amount),
            "aggregator_fee": str(payment.aggregator_fee),
        }


@shared_task
def process_disbursement_task(webhook_data):
    from payments.payouts import reconcile_payout

    reconcile_payout(
        webhook_data.get("external_reference"), webhook_data.get("reference")
    )


@shared_task
def check_pending_donations():
    # No age-based failure. Recover new intents and outstanding recurring prompts.
    from datetime import timedelta
    from django.utils import timezone
    from django.db.models import Q, F

    recent = timezone.now() - timedelta(days=7)
    candidates = (
        Donation.objects.filter(
            Q(attempt__isnull=False) | Q(recurring_plan__pending_donation_id=F("pk")),
            created_at__gte=recent,
            status__in=["PENDING", "FAILED"],
            payment__payment_reference__isnull=False,
        )
        .exclude(payment__payment_reference="")
        .values_list("pk", "payment__payment_reference", "attempt__provider")
    )
    for pk, ref, provider in candidates.iterator():
        if provider == "STRIPE":
            verify_card.delay(str(pk), ref)
        else:
            process_payment_task.delay(
                {"external_reference": str(pk), "reference": ref}
            )
    for ref, provider_ref in Disbursement.objects.filter(
        status="PENDING",
        transaction__gateway_transaction_id__startswith="withdraw:",
    ).values_list("external_reference", "gateway_transaction_id"):
        if provider_ref:
            process_disbursement_task.delay(
                {"external_reference": ref, "reference": provider_ref}
            )
