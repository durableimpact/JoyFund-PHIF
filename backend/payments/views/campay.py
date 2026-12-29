import logging

from django.conf import settings
from django.db import transaction as db_transaction
from drf_yasg.utils import swagger_auto_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.utils.permissions import IsSystemAdmin
from hospitals.models import Hospital
from utils.campay import CamPayManager

from ..models import Disbursement
from ..serializers.campay import (
    CampayBalanceSerializer,
    CampayDisburseSerializer,

    CampayTransactionStatusSerializer,
    CampayTransactionStatusRequestSerializer,
)

logger = logging.getLogger(__name__)


class CampayBalanceView(APIView):
    """
    Retrieve the current CamPay wallet balance (total, MTN, Orange).
    Only accessible by System Admins.
    """
    permission_classes = [IsAuthenticated, IsSystemAdmin]

    @swagger_auto_schema(
        tags=['Payments — Campay'],
        operation_summary="Get CamPay Balance",
        operation_description=(
            "Returns the current CamPay application wallet balance "
            "broken down by operator (MTN / Orange).\n\n"
            "**Permissions:** System Admin only"
        ),
        responses={200: CampayBalanceSerializer()},
    )
    def get(self, request):
        campay = CamPayManager(
            app_username=settings.CAMPAY_APP_USERNAME,
            app_password=settings.CAMPAY_APP_PASSWORD,
            environment=settings.CAMPAY_ENVIRONMENT,
        )

        try:
            balance = campay.get_balance()
        except Exception:
            logger.warning("Balance request failed")
            return Response(
                {"error": "Balance request failed"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        serializer = CampayBalanceSerializer(data={
            "total_balance": balance.get("total_balance", 0),
            "mtn_balance": balance.get("mtn_balance", 0),
            "orange_balance": balance.get("orange_balance", 0),
            "currency": balance.get("currency", "XAF"),
        })
        serializer.is_valid(raise_exception=True)
        return Response(serializer.data)


class CampayDisburseView(APIView):
    """
    Disburse funds via CamPay Mobile Money to a recipient's phone.
    Creates a Disbursement record, a DISBURSEMENT Transaction,
    and deducts the amount from the EscrowAccount balance.
    Only accessible by System Admins.
    """
    permission_classes = [IsAuthenticated, IsSystemAdmin]

    @swagger_auto_schema(
        tags=['Payments — Campay'],
        operation_summary="Disburse via CamPay",
        operation_description=(
            "Sends money via CamPay Mobile Money to a recipient's phone. "
            "Disabled. A reservation must commit before any provider request.\n\n"
            "**Permissions:** System Admin only"
        ),
        request_body=CampayDisburseSerializer,
        responses={202: "Reserved", 403: "Disabled"},
    )
    def post(self, request):
        from uuid import UUID
        from django.db import IntegrityError
        from payments.payouts import record

        if not (settings.CAMPAY_WITHDRAWALS_ENABLED and settings.CAMPAY_WITHDRAW_TYPE
                and settings.CAMPAY_APP_USERNAME and settings.CAMPAY_APP_PASSWORD):
            return Response({"error": "Withdrawals disabled."}, status=403)
        serializer = CampayDisburseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            ref = str(UUID(str(request.data.get("idempotency_key"))))
            hospital = Hospital.objects.get(pk=data.get("hospital"), is_active=True)
            if Disbursement.objects.filter(external_reference=ref).exists():
                return Response({"error": "Payout conflict."}, status=409)
        except (ValueError, Hospital.DoesNotExist):
            return Response({"error": "Provide hospital and unique UUID."}, status=400)
        manager = CamPayManager(settings.CAMPAY_APP_USERNAME, settings.CAMPAY_APP_PASSWORD,
                                settings.CAMPAY_ENVIRONMENT)
        phone = manager.normalize_phone_number(data["phone"])
        if not manager.validate_phone_number(phone) or (
            settings.CAMPAY_ENVIRONMENT == "DEV" and data["amount"] > 25
        ):
            return Response(status=400)
        try:
            with db_transaction.atomic(durable=True):
                item = record(request.user, automated=True, hospital=hospital,
                              external_reference=ref, recipient_phone=phone,
                              payment_method="MOMO", amount=data["amount"], notes=data["description"])
        except IntegrityError:
            return Response({"error": "Payout conflict."}, status=409)
        try:
            result = manager.disburse_payment(amount=item.amount, phone=phone,
                                              description=item.notes, external_reference=ref)
            reference = result.get("reference")
            if isinstance(reference, str) and reference.strip():
                Disbursement.objects.filter(pk=item.pk).update(gateway_transaction_id=reference)
        except Exception:
            logger.warning("Withdrawal requires reconciliation: %s", item.pk)
        return Response({"id": item.pk, "state": "PENDING"}, status=202)


class CampayTransactionStatusView(APIView):
    """
    Look up the status of a CamPay transaction by its reference.
    Only accessible by System Admins.
    """
    permission_classes = [IsAuthenticated, IsSystemAdmin]

    @swagger_auto_schema(
        tags=['Payments — Campay'],
        operation_summary="Check CamPay Transaction Status",
        operation_description=(
            "Looks up the current status of a CamPay transaction "
            "using the transaction reference returned by a previous "
            "collect or disburse call.\n\n"
            "**Permissions:** System Admin only"
        ),
        query_serializer=CampayTransactionStatusRequestSerializer,
        responses={200: CampayTransactionStatusSerializer()},
    )
    def get(self, request):
        ref_serializer = CampayTransactionStatusRequestSerializer(data=request.query_params)
        ref_serializer.is_valid(raise_exception=True)
        reference = ref_serializer.validated_data["reference"]

        campay = CamPayManager(
            app_username=settings.CAMPAY_APP_USERNAME,
            app_password=settings.CAMPAY_APP_PASSWORD,
            environment=settings.CAMPAY_ENVIRONMENT,
        )

        try:
            status_data = campay.check_transaction_status(reference)
        except Exception:
            logger.warning("Status request failed")
            return Response(
                {"error": "Status request failed"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        serializer = CampayTransactionStatusSerializer(data={
            "reference": status_data.get("reference", reference),
            "external_reference": status_data.get("external_reference", ""),
            "status": status_data.get("status", "UNKNOWN"),
            "amount": status_data.get("amount", ""),
            "currency": status_data.get("currency", ""),
            "operator": status_data.get("operator", ""),
            "code": status_data.get("code", ""),
            "operator_reference": status_data.get("operator_reference", ""),
        })
        serializer.is_valid(raise_exception=True)
        return Response(serializer.data)
