"""Hosted card payments only. A signed event is a hint to retrieve the session."""

import stripe
from django.conf import settings
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import CollectionAttempt


def create(donation, target):
    session = stripe.checkout.Session.create(
        api_key=settings.STRIPE_SECRET_KEY,
        idempotency_key=str(donation.pk),
        mode="payment",
        payment_method_types=["card"],
        client_reference_id=str(donation.pk),
        success_url=target,
        cancel_url=target,
        line_items=[
            dict(
                quantity=1,
                price_data=dict(
                    currency="xaf",
                    unit_amount=int(donation.amount),
                    product_data=dict(name="JoyFund donation"),
                ),
            )
        ],
    )
    return session.id, session.url


def verify(reference, external, amount):
    session = stripe.checkout.Session.retrieve(
        reference,
        api_key=settings.STRIPE_SECRET_KEY,
        expand=["payment_intent.latest_charge.balance_transaction"],
    )
    if (
        session.id != reference
        or session.client_reference_id != external
        or session.currency != "xaf"
        or session.amount_total != amount
        or session.mode != "payment"
    ):
        raise ValueError("Session mismatch")
    if session.status != "complete" or session.payment_status != "paid":
        return {"status": "PENDING"}
    intent = session.payment_intent
    charge = intent.latest_charge
    if (
        intent.status != "succeeded"
        or intent.currency != "xaf"
        or intent.amount_received != amount
        or not charge.paid
        or not charge.captured
        or charge.amount_refunded
        or charge.disputed
        or charge.payment_method_details.type != "card"
    ):
        raise ValueError("Charge mismatch")
    balance = charge.balance_transaction
    if (
        not balance
        or balance.currency != "xaf"
        or balance.amount != amount
        or not 0 < balance.net <= amount
        or balance.net + balance.fee != amount
    ):
        raise ValueError("Settlement requires review")
    if balance.status != "available":
        return {"status": "PENDING"}
    return dict(
        status="SUCCESSFUL",
        reference=reference,
        external_reference=external,
        amount=amount,
        app_amount=balance.net,
        operator="CARD",
    )


class StripeWebhook(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        if not settings.STRIPE_WEBHOOK_SECRET or not settings.STRIPE_SECRET_KEY:
            return Response(status=503)
        try:
            event = stripe.Webhook.construct_event(
                request.body,
                request.headers.get("Stripe-Signature", ""),
                settings.STRIPE_WEBHOOK_SECRET,
            )
        except (ValueError, stripe.SignatureVerificationError):
            return Response(status=400)
        if event.type in (
            "checkout.session.completed",
            "checkout.session.async_payment_succeeded",
        ):
            from .tasks.process_payment import verify_card

            ref = event.data.object.id
            item = CollectionAttempt.objects.filter(
                provider="STRIPE",
                donation__payment__payment_reference=ref,
                donation__status="PENDING",
            ).first()
            if item:
                verify_card.delay(str(item.donation_id), ref)
        return Response(status=202)
