from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("campaigns", "0014_rename_other_community_to_family")]
    operations = [
        migrations.AddField(
            model_name="campaign", name="initial_donation_gate",
            field=models.BooleanField(default=False, editable=False),
        ),
        migrations.AddField(
            model_name="campaign", name="initial_donation_paid_at",
            field=models.DateTimeField(null=True, blank=True, editable=False),
        ),
        migrations.AddField(
            model_name="campaign", name="publish_after_initial_donation",
            field=models.BooleanField(default=False, editable=False),
        ),
        migrations.AddConstraint(
            model_name="campaign",
            constraint=models.CheckConstraint(
                condition=(
                    models.Q(initial_donation_gate=False)
                    | (
                        models.Q(initial_donation_paid_at__isnull=False)
                        & (
                            models.Q(supports_specific_person=False)
                            | models.Q(verification_status__isnull=False, verification_status="VERIFIED")
                        )
                    )
                    | (models.Q(is_public=False, is_active=False) & ~models.Q(status="ACTIVE"))
                ),
                name="joyfund_publication_requires_initial_donation",
            ),
        ),
    ]
