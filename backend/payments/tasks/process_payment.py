import json
import logging
from decimal import Decimal, InvalidOperation

from celery import shared_task
from celery.exceptions import Retry
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from requests.exceptions import RequestException

from campaigns.models import Donation, Payment
from payments.models import Transaction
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

    if provider_status == "FAILED":
        return {
            "status": provider_status,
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

    app_amount = _decimal_value(
        transaction_data.get("app_amount", amount),
        "received amount",
    )
    if app_amount <= 0 or app_amount > amount:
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
                exc_info=True,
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
            if payment.payment_status == "SUCCESS":
                return {"status": "success", "message": "Payment already processed"}

            if payment.amount != expected_amount:
                return {
                    "status": "error",
                    "message": "Donation amount changed during CamPay verification.",
                }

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

    except Retry:
        raise
    except Exception as e:
        logger.exception(f"Error processing payment: {str(e)}")
        return {"status": "error", "message": str(e)}


@shared_task
def process_disbursement_task(webhook_data: dict):
    """
    Process payment webhook data asynchronously for Disbursements.
    """
    try:
        logger.info(
            f"Starting process_disbursement_task for ref: {webhook_data.get('external_reference')}"
        )

        campay_reference = webhook_data.get("reference")
        external_reference = webhook_data.get("external_reference")
        status = webhook_data.get("status")

        if not external_reference:
            logger.error("Missing external_reference in webhook data")
            return {
                "status": "error",
                "message": "Missing external_reference in webhook data",
            }

        with transaction.atomic():
            tx = (
                Transaction.objects.filter(id=external_reference)
                .select_for_update()
                .first()
            )
            if not tx or tx.type != "DISBURSEMENT":
                logger.error(
                    f"Disbursement Transaction not found for: {external_reference}"
                )
                return {
                    "status": "error",
                    "message": "Disbursement Transaction not found",
                }

            tx.gateway_transaction_id = campay_reference
            if status == "SUCCESSFUL":
                tx.status = "SUCCESSFUL"
                tx.save()
                return {
                    "status": "success",
                    "message": "Disbursement processed successfully",
                    "transaction_id": str(tx.id),
                }
            else:
                # If failed, we need to refund the source account
                tx.status = "FAILED"
                tx.save()
                if tx.source:
                    # Return funds to the source account
                    tx.source.balance += tx.amount
                    tx.source.save()
                return {
                    "status": "failed",
                    "message": "Disbursement failed and funds refunded",
                    "transaction_id": str(tx.id),
                }

    except Exception as e:
        logger.exception(f"Error processing disbursement callback: {str(e)}")
        return {"status": "error", "message": str(e)}


@shared_task
def check_pending_donations():
    """
    Check for donations that have been in PENDING state for more than 30 minutes and mark them as FAILED.
    """
    try:
        # Calculate the cutoff time (30 minutes ago)
        cutoff_time = timezone.now() - timezone.timedelta(minutes=30)

        # Find pending donations older than cutoff time
        pending_donations = Donation.objects.filter(
            status="PENDING", created_at__lt=cutoff_time
        )
        recurring_donation_ids = list(
            pending_donations.filter(recurring_plan__isnull=False).values_list(
                "pk", flat=True
            )
        )
        failed_recurring_count = 0
        for donation_id in recurring_donation_ids:
            with transaction.atomic():
                donation = (
                    Donation.objects.select_for_update()
                    .select_related("payment")
                    .filter(pk=donation_id, status="PENDING")
                    .first()
                )
                if not donation:
                    continue
                failed_recurring_count += 1
                donation.status = "FAILED"
                donation.save(update_fields=["status", "updated_at"])
                donation.payment.payment_status = "FAILED"
                donation.payment.save(
                    update_fields=["payment_status", "updated_at"]
                )
                from campaigns.recurrence import process_recurring_payment_result

                process_recurring_payment_result(donation, successful=False)

        pending_donations = pending_donations.filter(recurring_plan__isnull=True)
        count = pending_donations.count() + failed_recurring_count

        if count > 0:
            logger.info(
                f"Found {count} pending donations older than 30 minutes. Marking as FAILED."
            )
            pending_donations.update(status="FAILED")

        return {
            "status": "success",
            "message": f"Marked {count} pending donations as FAILED",
            "count": count,
        }

    except Exception as e:
        logger.exception(f"Error checking pending donations: {str(e)}")
        return {
            "status": "error",
            "message": f"Error checking pending donations: {str(e)}",
        }
