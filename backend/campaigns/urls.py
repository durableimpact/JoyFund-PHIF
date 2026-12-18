from django.urls import path
from rest_framework_nested import routers
from rest_framework.routers import SimpleRouter

from campaigns.views import (
    CampaignViewSet,
    DonationViewSet,
    NestedDonationViewSet,
    DonationCreateViewSet,
    CommunityDonationCreateAPIView,
    CommunityDonationSummaryAPIView,
    IndividualDonationReceiptAPIView,
    CampaignAvailableBalanceListView,
    CampaignReviewViewSet,
    RecurringDonationCancelAPIView,
    RecurringDonationClaimAPIView,
)

app_name = "campaigns"

# ============================================================================
# DONATIONS - System-wide across all campaigns
# GET /api/campaigns/donations/ - List all donations
# GET /api/campaigns/donations/{id}/ - Get specific donation
# GET /api/campaigns/donations/my-donations/ - Get authenticated donor's donations
# ============================================================================
# IMPORTANT: Register donations FIRST so specific routes match before generic ones
donations_router = SimpleRouter()
donations_router.register(r"donations", DonationViewSet, basename="donation")

# ============================================================================
# CAMPAIGN DONATIONS - Nested under specific campaigns
# GET /api/campaigns/{campaign_id}/donations/ - Donations for campaign
# GET /api/campaigns/{campaign_id}/donations/{id}/ - Specific donation
# POST /api/campaigns/{campaign_id}/donate/ - Create donation
# ============================================================================
campaigns_router = SimpleRouter()
campaigns_router.register(r"", CampaignViewSet, basename="campaign")

nested_donations = routers.NestedSimpleRouter(
    campaigns_router,
    r"",
    lookup="campaign"
)
nested_donations.register(
    r"donations",
    NestedDonationViewSet,
    basename="campaign-donations"
)
nested_donations.register(
    r"donate",
    DonationCreateViewSet,
    basename="campaign-donate"
)

# ============================================================================
# CAMPAIGN REVIEWS - Staff-only endpoints for beneficiary verification
# GET /api/campaigns/reviews/pending-verification/ - List pending reviews
# POST /api/campaigns/reviews/{id}/assign-reviewer/ - Self-assign reviewer
# POST /api/campaigns/reviews/{id}/verify-beneficiary/ - Link and verify
# POST /api/campaigns/reviews/{id}/reject-verification/ - Reject with reason
# ============================================================================
reviews_router = SimpleRouter()
reviews_router.register(r"reviews", CampaignReviewViewSet, basename="campaign-reviews")

urlpatterns = (
    # Register specific routes FIRST, generic routes LAST
    [
        path(
            "community-donations/",
            CommunityDonationCreateAPIView.as_view(),
            name="community-donation-create",
        ),
        path(
            "individual-donations/receipt/",
            IndividualDonationReceiptAPIView.as_view(),
            name="individual-donation-receipt",
        ),
        path(
            "community-donations/<str:community>/summary/",
            CommunityDonationSummaryAPIView.as_view(),
            name="community-donation-summary",
        ),
        path(
            "recurring-donations/claim/",
            RecurringDonationClaimAPIView.as_view(),
            name="recurring-donation-claim",
        ),
        path(
            "recurring-donations/cancel/",
            RecurringDonationCancelAPIView.as_view(),
            name="recurring-donation-cancel",
        ),
    ]
    + donations_router.urls
    + reviews_router.urls
    + nested_donations.urls
    + campaigns_router.urls
    + [
        # Admin only list of campaigns with balances
        path(
            "available-balances/",
            CampaignAvailableBalanceListView.as_view(),
            name="campaign-available-balances",
        ),
    ]
)
