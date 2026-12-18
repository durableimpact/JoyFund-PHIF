"""Campaign activation after verified CamPay payment and beneficiary review."""
from django.db import transaction
from django.utils import timezone

from campaigns.models import Campaign
from core.cache import invalidate_group


def activate_paid_campaign(campaign):
    """Apply approval only when both gates are satisfied. Caller holds the row lock."""
    if (
        not campaign.initial_donation_gate
        or campaign.initial_donation_required
        or campaign.status != Campaign.CampaignStatus.DRAFT
        or (campaign.supports_specific_person
            and campaign.verification_status != Campaign.VerificationStatus.VERIFIED)
    ):
        return
    campaign.status = Campaign.CampaignStatus.ACTIVE
    campaign.is_active = True
    campaign.is_public = campaign.publish_after_initial_donation
    campaign.save(update_fields=["status", "is_active", "is_public"])
    transaction.on_commit(lambda: invalidate_group("campaigns"))


@transaction.atomic
def record_verified_initial_donation(donation, verified_amount):
    """Called only by the donation worker after successful CamPay verification."""
    if not donation.campaign_id or not donation.donor_id:
        return
    campaign = (
        Campaign.objects.select_for_update()
        .filter(pk=donation.campaign_id, initial_donation_gate=True)
        .first()
    )
    if (
        not campaign
        or not campaign.initial_donation_required
        or donation.donor_id != campaign.donor_id
        or donation.status != "SUCCESS"
        or donation.payment.payment_status != "SUCCESS"
        or verified_amount < campaign.initial_donation_minimum
    ):
        return
    campaign.initial_donation_paid_at = timezone.now()
    campaign.save(update_fields=["initial_donation_paid_at"])
    activate_paid_campaign(campaign)
    transaction.on_commit(lambda: invalidate_group("campaign_reviews"))
