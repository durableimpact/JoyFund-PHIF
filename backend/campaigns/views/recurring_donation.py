from django.core import signing
from django.core.cache import cache
from django.core.exceptions import ObjectDoesNotExist
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role
from campaigns.models import RecurringDonation
from campaigns.recurrence import (
    CANCELLATION_TOKEN_SALT,
    hash_token,
    next_occurrence_after,
)


class RecurringDonationClaimAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if getattr(request.user, "role", None) != Role.DONOR:
            return Response(
                {"error": "A donor account is required to continue."},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            donor = request.user.donor
        except ObjectDoesNotExist:
            return Response(
                {"error": "A donor profile is required to continue."},
                status=status.HTTP_403_FORBIDDEN,
            )

        token = request.data.get("resume_token", "")
        if not isinstance(token, str) or not token:
            return Response(
                {"error": "A recurring setup token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            plan = (
                RecurringDonation.objects.select_for_update()
                .select_related("initial_donation")
                .filter(resume_token_hash=hash_token(token))
                .first()
            )
            if not plan:
                return Response(
                    {"error": "This recurring setup link is invalid or already used."},
                    status=status.HTTP_404_NOT_FOUND,
                )
            if (
                not plan.resume_token_expires_at
                or plan.resume_token_expires_at <= timezone.now()
            ):
                return Response(
                    {"error": "This recurring setup has expired."},
                    status=status.HTTP_410_GONE,
                )
            if (
                plan.status != RecurringDonation.Status.PENDING_ACCOUNT
                or plan.initial_donation.status != "SUCCESS"
                or not plan.first_payment_at
            ):
                return Response(
                    {"error": "The initial donation has not been confirmed yet."},
                    status=status.HTTP_409_CONFLICT,
                )
            if plan.donor_id and plan.donor_id != donor.pk:
                return Response(
                    {"error": "This recurring donation belongs to another account."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            plan.donor = donor
            plan.activate_after_account_claim()
            plan.save(
                update_fields=[
                    "donor",
                    "status",
                    "next_payment_at",
                    "next_occurrence",
                    "resume_token_hash",
                    "resume_token_expires_at",
                    "updated_at",
                ]
            )

            initial_donation = plan.initial_donation
            initial_donation.donor = donor
            initial_donation.save(update_fields=["donor", "updated_at"])

        cache.delete("donation_list_all")
        cache.delete(f"donation_list_campaign_{plan.campaign_id}")
        cache.delete(f"campaign_detail_{plan.campaign_id}")
        try:
            cache.delete_pattern("view_cache:donation:*")
        except AttributeError:
            cache.delete("view_cache:donation")

        return Response(
            {
                "status": plan.status,
                "frequency": plan.frequency,
                "next_payment_at": plan.next_payment_at,
            },
            status=status.HTTP_200_OK,
        )


class RecurringDonationCancelAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token = request.data.get("token", "")
        if not isinstance(token, str) or not token:
            return Response(
                {"error": "A cancellation token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            plan_id = signing.loads(token, salt=CANCELLATION_TOKEN_SALT)
        except signing.BadSignature:
            return Response(
                {"error": "This cancellation link is invalid."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            plan = (
                RecurringDonation.objects.select_for_update()
                .filter(pk=plan_id)
                .first()
            )
            if not plan:
                return Response(
                    {"error": "Recurring donation not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )
            if plan.status != RecurringDonation.Status.CANCELLED:
                plan.status = RecurringDonation.Status.CANCELLED
                plan.next_payment_at = None
                plan.save(update_fields=["status", "next_payment_at", "updated_at"])

        return Response({"status": plan.status}, status=status.HTTP_200_OK)



