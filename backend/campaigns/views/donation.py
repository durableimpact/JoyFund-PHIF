from datetime import timedelta
from decimal import Decimal

from django.core import signing
from django.core.cache import cache
from django.db.models import Sum, Count
from django.db.models.functions import TruncDate, TruncWeek, TruncMonth
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_yasg.utils import swagger_auto_schema
from drf_yasg import openapi
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from campaigns.models import Campaign, Donation
from campaigns.serializers import (
    DonationCreateSerializer,
    DonationListSerializer,
)
from logs.services import LogService

from campaigns.serializers.donation import PublicDonationSerializer
from payments.checkout import checkout, SALT


_TAG = ["Donations"]
CACHE_TIMEOUT = 30


class NestedDonationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """
    ViewSet for managing donations nested under a campaign.
    - GET /api/campaigns/<campaign_id>/donations/ - List donations for a campaign
    - GET /api/campaigns/<campaign_id>/donations/<id>/ - Get a specific donation
    """
    permission_classes = [AllowAny]
    filter_backends = [OrderingFilter]
    ordering_fields = ['net_amount', 'created_at']
    ordering = ['-created_at']

    serializer_class = PublicDonationSerializer

    def _get_campaign(self):
        return get_object_or_404(Campaign, id=self.kwargs["campaign_pk"], is_public=True, is_active=True)

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Donation.objects.none()
        return Donation.objects.filter(campaign=self._get_campaign(), status="SUCCESS")

    @action(detail=False, methods=['get'], url_path='chart')
    @swagger_auto_schema(
        tags=_TAG,
        manual_parameters=[
            openapi.Parameter(
                'period',
                openapi.IN_QUERY,
                description='Time period: 7d, 30d, 90d, 1y, all',
                type=openapi.TYPE_STRING,
                enum=['7d', '30d', '90d', '1y', 'all'],
                default='30d',
            ),
        ],
        operation_description='Donation chart data for a campaign, grouped by day/week/month.',
    )
    def chart(self, request, *args, **kwargs):
        from collections import OrderedDict

        campaign_id = self._get_campaign().pk
        period = request.query_params.get('period', '30d')

        now = timezone.now()
        period_map = {
            '7d': timedelta(days=7),
            '30d': timedelta(days=30),
            '90d': timedelta(days=90),
            '1y': timedelta(days=365),
        }

        cache_key = f'donation_net_chart_{campaign_id}_{period}'
        cached = cache.get(cache_key)
        if cached is not None:
            return Response(cached, status=status.HTTP_200_OK)

        donations = Donation.objects.filter(
            campaign_id=campaign_id,
            status='SUCCESS',
        )

        # Determine date range and truncation
        if period == '1y':
            trunc_fn = TruncWeek
            if period in period_map:
                start_date = (now - period_map[period]).date()
            else:
                start_date = donations.order_by('created_at').values_list('created_at', flat=True).first()
                start_date = start_date.date() if start_date else now.date()
            end_date = now.date()
            # Build all weeks
            full_range = OrderedDict()
            cursor = start_date
            while cursor <= end_date:
                key = cursor.strftime('%Y-W%W')
                full_range[key] = {'date': cursor, 'total_amount': Decimal('0'), 'count': 0}
                cursor += timedelta(weeks=1)
        elif period == 'all':
            trunc_fn = TruncMonth
            first = donations.order_by('created_at').values_list('created_at', flat=True).first()
            start_date = first.date() if first else now.date()
            end_date = now.date()
            full_range = OrderedDict()
            cursor = start_date.replace(day=1)
            while cursor <= end_date:
                key = cursor.strftime('%Y-%m')
                full_range[key] = {'date': cursor, 'total_amount': Decimal('0'), 'count': 0}
                # Move to next month
                if cursor.month == 12:
                    cursor = cursor.replace(year=cursor.year + 1, month=1)
                else:
                    cursor = cursor.replace(month=cursor.month + 1)
        else:
            trunc_fn = TruncDate
            if period in period_map:
                start_date = (now - period_map[period]).date()
            else:
                start_date = now.date() - timedelta(days=30)
            end_date = now.date()
            full_range = OrderedDict()
            cursor = start_date
            while cursor <= end_date:
                key = cursor.strftime('%Y-%m-%d')
                full_range[key] = {'date': cursor, 'total_amount': Decimal('0'), 'count': 0}
                cursor += timedelta(days=1)

        if period in period_map:
            donations = donations.filter(created_at__gte=now - period_map[period])

        daily = (
            donations
            .annotate(date=trunc_fn('created_at'))
            .values('date')
            .annotate(
                total_amount=Sum('net_amount'),
                count=Count('id'),
            )
            .order_by('date')
        )

        # Merge DB results into the full range
        for entry in daily:
            dt = entry['date']
            if period == '1y':
                key = dt.strftime('%Y-W%W')
            elif period == 'all':
                key = dt.strftime('%Y-%m')
            else:
                key = dt.strftime('%Y-%m-%d')
            if key in full_range:
                full_range[key]['total_amount'] = entry['total_amount'] or Decimal('0')
                full_range[key]['count'] = entry['count']

        series = [
            {
                'date': v['date'].strftime('%Y-%m-%d'),
                'total_amount': str(v['total_amount']),
                'count': v['count'],
            }
            for v in full_range.values()
        ]

        totals = donations.aggregate(
            total_amount=Sum('net_amount'),
            total_count=Count('id'),
        )

        result = {
            'period': period,
            'series': series,
            'totals': {
                'amount': str(totals['total_amount'] or Decimal('0')),
                'count': totals['total_count'],
            },
        }

        cache.set(cache_key, result, CACHE_TIMEOUT)
        return Response(result, status=status.HTTP_200_OK)


class DonationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """
    System-wide donations endpoint — designed for the landing page.

    - GET /api/campaigns/donations/           — List all donations (lightweight)
    - GET /api/campaigns/donations/{id}/      — Retrieve a single donation (full detail)
    - GET /api/campaigns/donations/recent/    — Donations from the last 30 minutes
    - GET /api/campaigns/donations/my-donations/ — Authenticated donor's own donations

    Filtering / search / ordering are supported on the list endpoint.
    """
    permission_classes = [AllowAny]
    filter_backends = [OrderingFilter]
    ordering_fields = ['net_amount', 'created_at']
    ordering = ['-created_at']

    serializer_class = PublicDonationSerializer

    def get_queryset(self):
        return Donation.objects.filter(status="SUCCESS", campaign__is_public=True, campaign__is_active=True)

    @action(detail=False, methods=['get'], url_path='recent')
    @swagger_auto_schema(
        tags=_TAG,
        operation_description='Returns donations created within the last N minutes (default 30). '
                              'Use ?minutes=N to customise.',
    )
    def recent(self, request, *args, **kwargs):
        try:
            minutes = int(request.query_params.get('minutes', 30))
        except (ValueError, TypeError):
            minutes = 30

        cutoff = timezone.now() - timedelta(minutes=minutes)

        queryset = self.filter_queryset(self.get_queryset().filter(created_at__gte=cutoff))
        page = self.paginate_queryset(queryset)
        if page is not None:
            return self.get_paginated_response(self.get_serializer(page, many=True).data)
        return Response(self.get_serializer(queryset, many=True).data)

    @action(
        detail=False,
        methods=['get'],
        permission_classes=[IsAuthenticated],
        url_path='my-donations',
    )
    @swagger_auto_schema(
        tags=_TAG,
        operation_description='Get all donations made by the authenticated donor.',
    )
    def my_donations(self, request, *args, **kwargs):
        """Get all donations made by the authenticated donor"""
        try:
            donor = request.user.donor
        except Exception:
            return Response(
                {'detail': 'Requesting user does not have a Donor profile.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        LogService.info(
            request,
            'donation.view_my_donations',
            user=request.user,
            description='Donor viewed their donation history',
            metadata={'donor_id': str(donor.id)},
        )

        donations = Donation.objects.select_related(
            'campaign',
            'donor__user',
        ).filter(donor=donor).order_by('-created_at')

        queryset = self.filter_queryset(donations)

        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = DonationListSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = DonationListSerializer(queryset, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    # ------------------------------------------------------------------


class DonationCreateViewSet(viewsets.GenericViewSet):
    permission_classes = [AllowAny]
    serializer_class = DonationCreateSerializer

    def create(self, request, *args, **kwargs):
        return checkout(request, legacy=True, campaign_id=kwargs["campaign_pk"])


class CommunityDonationCreateAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        return checkout(request, legacy=True)


INDIVIDUAL_RECEIPT_SALT = "joyfund.individual-donation-receipt"
INDIVIDUAL_RECEIPT_MAX_AGE = timedelta(days=7)


class IndividualDonationReceiptAPIView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        receipt = request.data.get("receipt")
        if not isinstance(receipt, str) or len(receipt) > 512:
            return Response(status=status.HTTP_404_NOT_FOUND)
        try:
            donation_id = signing.loads(
                receipt,
                salt=INDIVIDUAL_RECEIPT_SALT,
                max_age=INDIVIDUAL_RECEIPT_MAX_AGE,
            )
        except signing.BadSignature:
            try:
                donation_id = signing.loads(receipt, salt=SALT, max_age=INDIVIDUAL_RECEIPT_MAX_AGE)
            except signing.BadSignature:
                return Response(status=404)

        payment_status = Donation.objects.filter(
            pk=donation_id,
            community=Donation.INDIVIDUAL_CHANNEL,
        ).values_list("status", flat=True).first()
        if payment_status is None:
            return Response(status=status.HTTP_404_NOT_FOUND)
        return Response(
            {"status": payment_status.lower()},
            headers={"Cache-Control": "no-store"},
        )


class CommunityDonationSummaryAPIView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, community):
        valid_communities = {value for value, _ in Donation.COMMUNITY_CHOICES}
        if community not in valid_communities:
            return Response(
                {"detail": "Community not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        donations = Donation.objects.filter(
            community=community,
            status="SUCCESS",
        ).order_by("-created_at")
        totals = donations.aggregate(
            total_raised=Sum("net_amount"),
            donation_count=Count("id"),
        )
        recent_donations = donations.select_related("donor")[:10]

        return Response(
            {
                "total_raised": str(totals["total_raised"] or Decimal("0.00")),
                "donation_count": totals["donation_count"],
                "recent_donations": PublicDonationSerializer(
                    recent_donations, many=True
                ).data,
            },
            status=status.HTTP_200_OK,
        )
