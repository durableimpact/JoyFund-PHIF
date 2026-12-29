import logging
from django.utils.decorators import method_decorator
from drf_yasg.utils import swagger_auto_schema
from rest_framework import viewsets, mixins
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.utils.permissions import IsSystemAdmin
from core.cache import cache_response
from ..filters import WebhookEventFilter
from ..models import WebhookEvent
from ..serializers.webhook import WebhookEventListSerializer, WebhookEventSerializer

from rest_framework.permissions import AllowAny

logger = logging.getLogger(__name__)


@method_decorator(
    name="list",
    decorator=swagger_auto_schema(
        tags=["Webhook"],
        operation_summary="List Webhook Events",
        operation_description=(
            "**Filters:** `gateway`, `event_type` (partial match), `received_after`, `received_before`\n\n"
            "**Search:** `event_type`\n\n"
            "**Ordering:** `event_type`, `received_at`"
        ),
    ),
)
@method_decorator(
    name="retrieve",
    decorator=swagger_auto_schema(
        tags=["Webhook"],
        operation_summary="Get Webhook Event",
    ),
)
class WebhookEventViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    """
    Read-only access to inbound webhook events from payment gateways.
    Accessible by System Admins only.

    Webhook events are recorded automatically when a payment provider
    sends a callback. They cannot be created or modified via the API.
    """

    queryset = WebhookEvent.objects.select_related("gateway").order_by("-received_at")
    permission_classes = [IsSystemAdmin]

    def get_serializer_class(self):
        if self.action == 'list':
            return WebhookEventListSerializer
        return WebhookEventSerializer
    filterset_class = WebhookEventFilter
    search_fields = ["event_type"]
    ordering_fields = ["event_type", "received_at"]
    ordering = ["-received_at"]

    @cache_response(group="webhook_events", timeout=60)
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @cache_response(group="webhook_events", timeout=60)
    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)


class PaymentWebhookView(APIView):
    """No unsigned CamPay ingress. Poll stored references until signing is confirmed."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response(status=405 if request.query_params else 204)

    def post(self, request):
        return Response({"error": "CamPay webhook verification unavailable."}, status=503)
