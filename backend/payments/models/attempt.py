from django.db import models


class CollectionAttempt(models.Model):
    key = models.UUIDField(primary_key=True)
    fingerprint = models.CharField(max_length=64)
    donation = models.OneToOneField(
        "campaigns.Donation", on_delete=models.PROTECT, related_name="attempt"
    )
    provider = models.CharField(max_length=10)
    link = models.TextField(blank=True)
    state = models.CharField(max_length=16, default="UNKNOWN")
    created_at = models.DateTimeField(auto_now_add=True)
