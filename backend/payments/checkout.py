"""Hosted collection. Never retry a provider call on idempotent replay."""

import json
import logging
import re
from urllib.parse import urlencode, urlsplit
from uuid import UUID
from datetime import timedelta

from django.conf import settings
from django.core import signing
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.crypto import salted_hmac
from rest_framework import serializers
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role
from campaigns.models import Campaign, Donation, Payment, RecurringDonation
from campaigns.recurrence import RESUME_TOKEN_MAX_AGE, hash_token
from campaigns.serializers import CommunityDonationCreateSerializer
from utils.campay import CamPayManager
from .models import CollectionAttempt, FeePolicy

logger = logging.getLogger(__name__)
DRINK = "3f3c61c4-0fdc-48a5-868e-625fdde422a7"
SALT = "payments.receipt.v1"


def approved_origin(value):
    try:
        url = urlsplit(value)
        return bool(
            url.hostname
            and url.scheme == "https"
            and value == f"https://{url.hostname}"
            and re.fullmatch(r"[a-z0-9.-]+", url.hostname)
        )
    except ValueError:
        return False


def valid_policy():
    rows = list(FeePolicy.objects.filter(is_active=True)[:2])
    return (
        len(rows) == 1
        and 0 <= rows[0].platform_fee_percentage <= 100
        and rows[0].platform_fee_percentage + rows[0].escrow_fee_percentage == 100
    )


def methods():
    common = (
        approved_origin(settings.FRONTEND_URL)
        and len(settings.SECRET_KEY) >= 32
        and not settings.SECRET_KEY.startswith("django-insecure-")
        and valid_policy()
    )
    origin = settings.CAMPAY_CHECKOUT_ORIGIN
    demo = settings.CAMPAY_ENVIRONMENT == "DEV"
    maximum = 25 if demo else min(settings.CAMPAY_MAX_XAF, 99999999)
    mobile = (
        common
        and settings.CAMPAY_ENVIRONMENT in {"DEV", "PROD"}
        and (not demo or settings.DEBUG)
        and settings.CAMPAY_APP_USERNAME
        and settings.CAMPAY_APP_PASSWORD
        and approved_origin(origin)
        and origin.endswith((".campay.net", ".campay.com"))
        and maximum >= 25
    )
    card = (
        common
        and settings.STRIPE_XAF_APPROVED
        and settings.STRIPE_SECRET_KEY
        and settings.STRIPE_WEBHOOK_SECRET
        and 0 < settings.STRIPE_MIN_XAF <= settings.STRIPE_MAX_XAF <= 99999999
        and settings.STRIPE_MAX_XAF >= 25
    )
    return [
        dict(
            provider="CAMPAY",
            method="MOMO",
            eligible=bool(mobile),
            minimum=25,
            maximum=maximum or None,
        ),
        dict(
            provider="STRIPE",
            method="CARD",
            eligible=bool(card),
            minimum=max(25, settings.STRIPE_MIN_XAF),
            maximum=settings.STRIPE_MAX_XAF or None,
        ),
    ]


def open_campaign(campaign):
    return (
        campaign.is_public
        and campaign.is_active
        and campaign.status == "ACTIVE"
        and not campaign.initial_donation_required
        and campaign.end_date > timezone.now()
        and not campaign.goal_reached
    )


class Input(CommunityDonationCreateSerializer):
    payment_method = success_url = failure_url = None
    campaign_id = serializers.UUIDField(required=False)
    community = serializers.ChoiceField(
        choices=Donation.POOLED_DONATION_CHOICES, required=False
    )
    provider = serializers.ChoiceField(choices=["CAMPAY", "STRIPE"])
    method = serializers.ChoiceField(choices=["MOMO", "CARD"])
    locale = serializers.ChoiceField(choices=["en", "fr"], default="en")
    recurring_frequency = serializers.ChoiceField(
        choices=RecurringDonation.Frequency.choices, required=False
    )
    message = serializers.CharField(
        max_length=2000, required=False, allow_blank=True, default=""
    )

    def validate(self, attrs):
        if ("community" in attrs) == ("campaign_id" in attrs):
            raise ValidationError("Choose one destination.")
        amount = attrs["amount"]
        if amount < 25 or amount != int(amount):
            raise ValidationError("Whole XAF, minimum 25.")
        if attrs["method"] == "MOMO" and not self.context["quote"]:
            phone = CamPayManager.normalize_phone_number(attrs["phone_number"])
            if not re.fullmatch(r"2376[0-9]{8}", phone):
                raise ValidationError("Cameroon mobile number required.")
            attrs["phone_number"] = phone
        else:
            attrs["phone_number"] = ""
        if attrs.get("recurring_frequency") and (
            str(attrs.get("campaign_id")) != DRINK or attrs["method"] != "MOMO"
        ):
            raise ValidationError(
                "Recurring prompts require Share a Drink mobile money."
            )
        if "community" in attrs:
            return super().validate(attrs)
        attrs["country_of_residence"] = attrs["group_name"] = ""
        return attrs


def receipt(item):
    return signing.dumps(str(item.donation_id), salt=SALT)


def resume(key):
    return salted_hmac("payments.resume", str(key), algorithm="sha256").hexdigest()


def state(item):
    return {"SUCCESS": "SUCCESSFUL", "FAILED": "FAILED"}.get(
        item.donation.status, item.state
    )


def response(item, fingerprint):
    if item.fingerprint != fingerprint:
        return Response({"error": "Idempotency key conflict."}, status=409)
    item.refresh_from_db()
    if timezone.now() - item.created_at >= timedelta(days=7):
        return Response({"error": "Receipt expired. Contact support."}, status=410)
    current = state(item)
    data = dict(
        receipt=receipt(item),
        state=current,
        payment_link=item.link if current == "PENDING" else None,
    )
    if item.donation.recurring_plan_id and not item.donation.donor_id:
        data["recurring_resume_token"] = resume(item.pk)
    return Response(data, status=201, headers={"Cache-Control": "no-store"})


def start(item, locale):
    donation = item.donation
    target = f"{settings.FRONTEND_URL}/{locale}/payment/receipt?" + urlencode(
        {"receipt": receipt(item)}
    )
    if item.provider == "STRIPE":
        from .stripe_checkout import create

        reference, link = create(donation, target)
        origin = "https://checkout.stripe.com"
    else:
        manager = CamPayManager(
            settings.CAMPAY_APP_USERNAME,
            settings.CAMPAY_APP_PASSWORD,
            settings.CAMPAY_ENVIRONMENT,
        )
        result = manager.create_payment_link(
            amount=int(donation.amount),
            phone=donation.payment.phone_number,
            description="JoyFund donation",
            external_reference=str(donation.pk),
            redirect_url=target,
            failure_redirect_url=target,
            payment_options="MOMO",
        )
        reference, link = result.get("reference"), result.get("link")
        origin = settings.CAMPAY_CHECKOUT_ORIGIN
    if not isinstance(reference, str) or not re.fullmatch(
        r"[A-Za-z0-9_-]{1,100}", reference
    ):
        raise ValueError("Missing reference")
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=donation.payment_id)
        if payment.payment_reference and payment.payment_reference != reference:
            raise ValueError("Reference conflict")
        payment.payment_reference = reference
        payment.save(update_fields=["payment_reference", "updated_at"])
        safe = (
            isinstance(link, str)
            and link.startswith(origin + "/")
            and len(link) <= 8192
        )
        CollectionAttempt.objects.filter(pk=item.pk, state="UNKNOWN").update(
            state="PENDING" if safe else "UNKNOWN", link=link if safe else ""
        )


def checkout(request, *, quote=False, legacy=False, campaign_id=None):
    if request.content_type != "application/json" or not isinstance(request.data, dict):
        raise ValidationError("JSON object required.")
    payload = dict(request.data)
    key = payload.pop("idempotency_key", request.headers.get("Idempotency-Key"))
    if legacy:
        if payload.pop("payment_method", "") not in (
            "MTN",
            "MTN_MOMO",
            "ORANGE",
            "ORANGE_MONEY",
        ):
            raise ValidationError("Use mobile money or v1 hosted checkout.")
        for field in ("success_url", "failure_url"):
            payload.pop(field, None)
        payload.update(provider="CAMPAY", method="MOMO")
        if campaign_id:
            payload["campaign_id"] = campaign_id
    elif type(payload.get("amount")) is not int:
        raise ValidationError("Integer XAF required.")
    serializer = Input(data=payload, context={"quote": quote})
    if payload.keys() - serializer.fields.keys():
        raise ValidationError("Unexpected fields.")
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    donor = (
        getattr(request.user, "donor", None)
        if getattr(request.user, "role", None) == Role.DONOR
        else None
    )
    if data.get("recurring_frequency") and request.user.is_authenticated and not donor:
        return Response(status=403)
    if not quote:
        try:
            key = UUID(str(key))
            if key.version != 4:
                raise ValueError
        except ValueError:
            raise ValidationError("A random UUID v4 idempotency key is required.")
        fingerprint = salted_hmac(
            "payments.intent",
            json.dumps([request.user.pk, data], sort_keys=True, default=str),
            algorithm="sha256",
        ).hexdigest()
        existing = CollectionAttempt.objects.filter(pk=key).first()
        if existing:
            return response(existing, fingerprint)
    route = next(
        (
            m
            for m in methods()
            if m["provider"] == data["provider"] and m["method"] == data["method"]
        ),
        None,
    )
    if not route:
        raise ValidationError("Unsupported payment method.")
    if not route["eligible"]:
        return Response({"error": "Payment method unavailable."}, status=503)
    amount = data["amount"]
    if not route["minimum"] <= amount <= route["maximum"]:
        raise ValidationError("Outside approved limits.")
    try:
        with transaction.atomic(durable=True):
            campaign = None
            if "campaign_id" in data:
                campaign = (
                    Campaign.objects.select_for_update()
                    .filter(pk=data["campaign_id"])
                    .first()
                )
                if not campaign:
                    raise NotFound()
                if campaign.initial_donation_required:
                    if not donor or donor.pk != campaign.donor_id:
                        raise NotFound()
                    if (
                        campaign.status != "DRAFT"
                        or campaign.end_date <= timezone.now()
                    ):
                        raise ValidationError("Campaign closed.")
                    if amount < campaign.initial_donation_minimum:
                        raise ValidationError(
                            {
                                "code": "initial_donation_minimum",
                                "minimum": campaign.initial_donation_minimum,
                            }
                        )
                    if campaign.donations.filter(
                        status="PENDING", donor=donor
                    ).exists():
                        existing = (
                            CollectionAttempt.objects.filter(pk=key).first()
                            if not quote
                            else None
                        )
                        if existing:
                            return response(existing, fingerprint)
                        return Response(
                            {"code": "initial_donation_pending"}, status=409
                        )
                elif not open_campaign(campaign):
                    raise NotFound()
            if quote:
                return Response(
                    dict(currency="XAF", amount=int(amount), fee=None, net=None)
                )
            payment = Payment.objects.create(
                amount=amount,
                payment_method=data["method"],
                phone_number=data["phone_number"],
            )
            donation = Donation.objects.create(
                campaign=campaign,
                payment=payment,
                donor=donor,
                amount=amount,
                community=data.get("community"),
                country_of_residence=data["country_of_residence"],
                group_name=data["group_name"],
                message=data["message"],
                donor_name="Anonymous"
                if data["is_anonymous"]
                else data["donor_name"] or "Anonymous",
                is_anonymous=data["is_anonymous"],
            )
            item = CollectionAttempt.objects.create(
                key=key,
                fingerprint=fingerprint,
                donation=donation,
                provider=data["provider"],
            )
            if data.get("recurring_frequency"):
                donation.recurring_plan = RecurringDonation.objects.create(
                    campaign=campaign,
                    initial_donation=donation,
                    donor=donor,
                    amount=amount,
                    frequency=data["recurring_frequency"],
                    status=RecurringDonation.Status.PENDING_INITIAL_PAYMENT,
                    resume_token_hash="" if donor else hash_token(resume(key)),
                    resume_token_expires_at=None
                    if donor
                    else timezone.now() + RESUME_TOKEN_MAX_AGE,
                )
                donation.save(update_fields=["recurring_plan", "updated_at"])
    except IntegrityError:
        existing = CollectionAttempt.objects.filter(pk=key).first()
        if not existing:
            raise
        return response(existing, fingerprint)
    try:
        start(item, data["locale"])
    except Exception:
        logger.warning("Checkout requires reconciliation for donation %s", donation.pk)
    return response(item, fingerprint)


class Capabilities(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(dict(currency="XAF", minimum=25, methods=methods()))


class Checkout(APIView):
    permission_classes = [AllowAny]
    quote = False

    def post(self, request):
        return checkout(request, quote=self.quote)


class Receipt(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            token = request.data.get("receipt")
            if not isinstance(token, str) or len(token) > 512:
                raise NotFound()
            pk = signing.loads(token, salt=SALT, max_age=604800)
            item = CollectionAttempt.objects.select_related("donation").get(
                donation_id=pk
            )
            if timezone.now() - item.created_at >= timedelta(days=7):
                return Response(status=410)
        except signing.SignatureExpired:
            return Response(status=410)
        except (signing.BadSignature, CollectionAttempt.DoesNotExist):
            raise NotFound()
        return Response(
            dict(state=state(item), amount=int(item.donation.amount), currency="XAF"),
            headers={"Cache-Control": "no-store"},
        )
