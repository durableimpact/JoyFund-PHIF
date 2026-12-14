import logging
from datetime import timedelta
from urllib.parse import urlencode

from celery import shared_task
from django.conf import settings
from django.db import models, transaction
from django.utils import timezone
from django.utils.html import escape

from accounts.tasks.send_mail import send_async_email
from campaigns.models import Donation, Payment, RecurringDonation
from campaigns.recurrence import create_cancellation_token
from utils.campay import CamPayManager

logger = logging.getLogger(__name__)
REMINDER_LEAD_TIME = timedelta(days=2)


def _reminder_content(plan, cancellation_token):
    user = plan.donor.user
    due_at = timezone.localtime(plan.next_payment_at)
    amount = f"{plan.amount:,.0f} XAF"
    cancel_url = (
        f"{settings.FRONTEND_URL.rstrip('/')}/en/recurring/cancel?"
        f"{urlencode({'token': cancellation_token})}"
    )
    greeting_name = escape(user.first_name or "donor")
    due_label = due_at.strftime("%d %B %Y")
    subject = "Reminder: your JoyFund recurring donation is coming up"
    plain_message = (
        f"Hello {user.first_name or 'donor'},\n\n"
        f"Your {plan.frequency.lower()} Share a Drink donation of {amount} "
        f"is due on {due_label}. A Mobile Money payment prompt will be sent "
        "to your saved number on that date and will need your approval.\n\n"
        f"To stop future donations, visit: {cancel_url}\n"
    )
    html_message = (
        f"<p>Hello {greeting_name},</p>"
        f"<p>Your {plan.frequency.lower()} Share a Drink donation of "
        f"<strong>{escape(amount)}</strong> is due on {escape(due_label)}. "
        "A Mobile Money payment prompt will be sent to your saved number on "
        "that date and will need your approval.</p>"
        f'<p><a href="{escape(cancel_url)}">Unsubscribe from recurring donations</a></p>'
    )
    return subject, plain_message, html_message, user.email


@shared_task
def process_recurring_donations():
    now = timezone.now()
    RecurringDonation.objects.filter(
        status=RecurringDonation.Status.PENDING_ACCOUNT,
        resume_token_expires_at__lte=now,
    ).update(
        status=RecurringDonation.Status.FAILED,
        resume_token_hash="",
        updated_at=now,
    )
    reminder_cutoff = now + REMINDER_LEAD_TIME
    reminder_ids = list(
        RecurringDonation.objects.filter(
            status=RecurringDonation.Status.ACTIVE,
            donor__isnull=False,
            next_payment_at__gt=now,
            next_payment_at__lte=reminder_cutoff,
        )
        .exclude(reminder_sent_for=models.F("next_payment_at"))
        .values_list("pk", flat=True)
    )

    for plan_id in reminder_ids:
        with transaction.atomic():
            plan = (
                RecurringDonation.objects.select_for_update()
                .select_related("donor__user")
                .filter(
                    pk=plan_id,
                    status=RecurringDonation.Status.ACTIVE,
                    next_payment_at__gt=now,
                    next_payment_at__lte=reminder_cutoff,
                )
                .first()
            )
            if not plan or plan.reminder_sent_for == plan.next_payment_at:
                continue
            cancellation_token = create_cancellation_token(plan.pk)
            due_at = plan.next_payment_at
            subject, plain_message, html_message, email = _reminder_content(
                plan, cancellation_token
            )
            plan.reminder_sent_for = due_at
            plan.save(update_fields=["reminder_sent_for", "updated_at"])
            transaction.on_commit(
                lambda subject=subject, email=email, html_message=html_message,
                plain_message=plain_message, plan_id=plan.pk, due_at=due_at: (
                    _queue_reminder(
                        subject,
                        email,
                        html_message,
                        plain_message,
                        plan_id,
                        due_at,
                    )
                )
            )

    due_ids = list(
        RecurringDonation.objects.filter(
            status=RecurringDonation.Status.ACTIVE,
            next_payment_at__lte=now,
        ).values_list("pk", flat=True)
    )
    for plan_id in due_ids:
        _initiate_due_payment_prompt(plan_id, now)


def _queue_reminder(subject, email, html_message, plain_message, plan_id, due_at):
    try:
        send_async_email.delay(subject, email, html_message, plain_message)
    except Exception:
        logger.exception("Could not queue recurring donation reminder for %s", plan_id)
        RecurringDonation.objects.filter(
            pk=plan_id,
            reminder_sent_for=due_at,
            status=RecurringDonation.Status.ACTIVE,
        ).update(reminder_sent_for=None)


def _initiate_due_payment_prompt(plan_id, now):
    with transaction.atomic():
        plan = (
            RecurringDonation.objects.select_for_update()
            .select_related(
                "campaign",
                "donor__user",
                "initial_donation__payment",
            )
            .filter(
                pk=plan_id,
                status=RecurringDonation.Status.ACTIVE,
                next_payment_at__lte=now,
            )
            .first()
        )
        if not plan:
            return

        initial = plan.initial_donation
        if initial.payment.payment_method not in {"MTN", "ORANGE"}:
            plan.status = RecurringDonation.Status.FAILED
            plan.next_payment_at = None
            plan.save(update_fields=["status", "next_payment_at", "updated_at"])
            logger.error("Recurring plan %s has an unsupported payment method", plan.pk)
            return

        payment = Payment.objects.create(
            payment_method=initial.payment.payment_method,
            phone_number=initial.payment.phone_number,
            amount=plan.amount,
            app_amount=plan.amount,
        )
        donation = Donation.objects.create(
            donor=plan.donor,
            campaign=plan.campaign,
            donor_name=initial.donor_name,
            amount=plan.amount,
            message=initial.message or "",
            is_anonymous=initial.is_anonymous,
            payment=payment,
            recurring_plan=plan,
        )
        plan.status = RecurringDonation.Status.PROMPT_PENDING
        plan.pending_donation = donation
        plan.save(update_fields=["status", "pending_donation", "updated_at"])

    try:
        campay = CamPayManager(
            app_username=settings.CAMPAY_APP_USERNAME,
            app_password=settings.CAMPAY_APP_PASSWORD,
            environment=settings.CAMPAY_ENVIRONMENT,
        )
        result = campay.collect_payment(
            amount=str(plan.amount),
            phone=initial.payment.phone_number,
            description=f"Recurring Share a Drink donation of {plan.amount} XAF",
            external_reference=str(donation.pk),
            wait_for_completion=False,
        )
        reference = result.get("reference") if isinstance(result, dict) else None
        if not reference and isinstance(result, dict):
            provider_data = result.get("data")
            if isinstance(provider_data, dict):
                reference = provider_data.get("reference")
        if not isinstance(reference, str) or not reference.strip():
            raise ValueError("CamPay did not return a collection reference.")
        payment.payment_reference = reference
        payment.save(update_fields=["payment_reference", "updated_at"])
        logger.info(
            "Started recurring payment prompt for plan %s, donation %s",
            plan.pk,
            donation.pk,
        )
    except Exception:
        logger.exception("Failed to initiate recurring payment prompt for plan %s", plan.pk)
        with transaction.atomic():
            locked_plan = RecurringDonation.objects.select_for_update().get(pk=plan_id)
            if (
                locked_plan.status == RecurringDonation.Status.PROMPT_PENDING
                and locked_plan.pending_donation_id == donation.pk
            ):
                donation.status = "FAILED"
                donation.save(update_fields=["status", "updated_at"])
                payment.payment_status = "FAILED"
                payment.save(update_fields=["payment_status", "updated_at"])
                from campaigns.recurrence import process_recurring_payment_result

                process_recurring_payment_result(donation, successful=False)

