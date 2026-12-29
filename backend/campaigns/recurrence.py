import hashlib
import secrets
from datetime import timedelta

from dateutil.relativedelta import relativedelta
from django.core import signing
from django.utils import timezone

from campaigns.models import RecurringDonation

CANCELLATION_TOKEN_SALT = "campaigns.recurring-donation-cancellation"
RESUME_TOKEN_MAX_AGE = timedelta(days=14)


def hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_resume_token():
    return secrets.token_urlsafe(32)


def create_cancellation_token(plan_id):
    return signing.dumps(str(plan_id), salt=CANCELLATION_TOKEN_SALT)


def occurrence_at(anchor, frequency, occurrence):
    if occurrence < 1:
        raise ValueError("Recurring occurrence must be at least one.")
    if frequency == RecurringDonation.Frequency.WEEKLY:
        return anchor + timedelta(weeks=occurrence)
    if frequency == RecurringDonation.Frequency.MONTHLY:
        return anchor + relativedelta(months=occurrence)
    raise ValueError("Unsupported recurring donation frequency.")


def next_occurrence_after(anchor, frequency, after):
    occurrence = 1
    due_at = occurrence_at(anchor, frequency, occurrence)
    while due_at <= after:
        occurrence += 1
        due_at = occurrence_at(anchor, frequency, occurrence)
    return due_at, occurrence


def process_recurring_payment_result(donation, successful):
    if not donation.recurring_plan_id:
        return

    plan = (
        RecurringDonation.objects.select_for_update()
        .filter(pk=donation.recurring_plan_id)
        .first()
    )
    if not plan or plan.status == RecurringDonation.Status.CANCELLED:
        return

    now = timezone.now()
    if donation.pk == plan.initial_donation_id:
        if plan.status != RecurringDonation.Status.PENDING_INITIAL_PAYMENT and not (
            successful and plan.status == RecurringDonation.Status.FAILED and not plan.first_payment_at
        ):
            return
        if not successful:
            plan.status = RecurringDonation.Status.FAILED
            plan.save(update_fields=["status", "updated_at"])
            return

        plan.first_payment_at = now
        if plan.donor_id:
            plan.status = RecurringDonation.Status.ACTIVE
            plan.next_payment_at = occurrence_at(plan.first_payment_at, plan.frequency, 1)
        else:
            plan.status = RecurringDonation.Status.PENDING_ACCOUNT
        plan.save(
            update_fields=[
                "first_payment_at",
                "status",
                "next_payment_at",
                "updated_at",
            ]
        )
        return

    if (
        plan.status != RecurringDonation.Status.PROMPT_PENDING
        or plan.pending_donation_id != donation.pk
    ):
        return
    plan.next_occurrence += 1
    plan.next_payment_at = occurrence_at(
        plan.first_payment_at, plan.frequency, plan.next_occurrence
    )
    plan.status = RecurringDonation.Status.ACTIVE
    plan.pending_donation = None
    plan.save(
        update_fields=[
            "next_occurrence",
            "next_payment_at",
            "status",
            "pending_donation",
            "updated_at",
        ]
    )
