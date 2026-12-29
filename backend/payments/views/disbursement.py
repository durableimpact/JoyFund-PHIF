from drf_yasg.utils import swagger_auto_schema
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction

from accounts.utils.permissions import IsSystemAdmin
from ..models import Disbursement, Transaction
from ..serializers.disbursement import (
    DisbursementSerializer,
    DisbursementCreateSerializer,
    DisbursementDetailSerializer,
    DisbursementStatisticsSerializer,
)


class DisbursementViewSet(viewsets.ModelViewSet):
    """System administrators record manual payouts and append corrections."""
    queryset = Disbursement.objects.select_related(
        'hospital', 'transaction', 'created_by'
    ).order_by('-created_at')
    serializer_class = DisbursementSerializer
    permission_classes = [IsSystemAdmin]
    http_method_names = ["get", "post", "head", "options"]
    filterset_fields = ['status', 'payment_method', 'hospital', 'voucher']
    search_fields = ['external_reference', 'gateway_transaction_id', 'hospital__name', 'voucher__voucher_code']
    ordering_fields = ['amount', 'status', 'created_at', 'disbursed_at']
    ordering = ['-created_at']

    def get_queryset(self):
        """Optimize queryset based on action."""
        queryset = super().get_queryset()
        if self.action == 'retrieve':
            queryset = queryset.select_related(
                'voucher__health_issue',
                'voucher__medical_claim',
                'voucher__medical_claim__hospital',
                'voucher__medical_claim__submitted_by__user',
                'voucher__medical_claim__reviewed_by__user'
            ).prefetch_related(
                'voucher__medical_claim__claim_items',
                'voucher__medical_claim__proofs'
            )
        return queryset

    def get_serializer_class(self):
        """Return appropriate serializer based on action."""
        if self.action == 'create':
            return DisbursementCreateSerializer
        elif self.action == 'retrieve':
            return DisbursementDetailSerializer
        elif self.action == 'statistics':
            return DisbursementStatisticsSerializer
        return DisbursementSerializer

    @swagger_auto_schema(
        tags=['Disbursement'],
        operation_summary='List Disbursements',
        operation_description=(
            'List all disbursement records with optional filtering and search.\n\n'
            '**Filters:** `status`, `payment_method`, `hospital`\n\n'
            '**Search:** `external_reference`, `gateway_transaction_id`, `hospital__name`\n\n'
            '**Ordering:** `amount`, `status`, `created_at`, `disbursed_at`'
        ),
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    def create(self, request, *args, **kwargs):
        from django.db import IntegrityError
        from payments.payouts import record

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if len(data.get("external_reference") or "") > 90:
            return Response({"error": "Reference too long."}, status=400)
        try:
            with transaction.atomic():
                item = record(request.user, **data)
        except IntegrityError:
            return Response({"error": "Payout conflict."}, status=409)
        return Response({"id": item.pk, "transaction_id": item.transaction_id}, status=201)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def correct(self, request, pk=None):
        from payments.payouts import reverse
        reason = request.data.get("reason")
        if not isinstance(reason, str) or not reason.strip() or len(reason) > 500:
            return Response({"error": "Correction reason required."}, status=400)
        item = Disbursement.objects.select_for_update().filter(
            pk=pk, status="COMPLETED", transaction__gateway_transaction_id__startswith="manual:"
        ).first()
        if not item or Transaction.objects.filter(
            gateway_transaction_id=f"reverse:{item.transaction_id}"
        ).exists():
            return Response({"error": "No correctable manual payout."}, status=409)
        reverse(item, str(request.user.pk), reason.strip())
        return Response({"reversed": item.pk})

    @swagger_auto_schema(
        tags=['Disbursement'],
        operation_summary='Get Disbursements by Hospital',
        operation_description='Get all disbursements for a specific hospital.',
        methods=['get'],
    )
    @action(detail=False, methods=['get'])
    def by_hospital(self, request):
        """Get disbursements filtered by hospital."""
        hospital_id = request.query_params.get('hospital_id')
        if not hospital_id:
            return Response(
                {'detail': 'hospital_id query parameter is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        queryset = self.get_queryset().filter(hospital_id=hospital_id)
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @swagger_auto_schema(
        tags=['Disbursement'],
        operation_summary='Get Statistics',
        operation_description='Get aggregated disbursement statistics by status and payment method.',
        methods=['get'],
        responses={200: DisbursementStatisticsSerializer},
    )
    @action(detail=False, methods=['get'])
    def statistics(self, request):
        """Get disbursement statistics."""
        from django.db.models import Sum, Count
        
        queryset = self.get_queryset()

        corrected = Transaction.objects.filter(
            type="REVERSAL", metadata__actor__isnull=False
        ).values_list("metadata__original", flat=True)
        completed = queryset.filter(status="COMPLETED").exclude(transaction_id__in=list(corrected))

        def breakdown(field):
            return {row[field]: [row["count"], row["total"]]
                    for row in queryset.values(field).annotate(count=Count("id"), total=Sum("amount"))}

        return Response({
            "total_disbursed": completed.aggregate(total=Sum("amount"))["total"] or 0,
            "total_pending": queryset.filter(status="PENDING").aggregate(total=Sum("amount"))["total"] or 0,
            "total_failed": queryset.filter(status="FAILED").aggregate(total=Sum("amount"))["total"] or 0,
            "by_status": breakdown("status"),
            "by_payment_method": breakdown("payment_method"),
            "total_count": queryset.count(),
        })
