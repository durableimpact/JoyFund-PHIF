import django.db.models.deletion
import uuid
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0013_deduplicate_devices"),
        ("campaigns", "0012_update_donation_fee_help_text"),
    ]

    operations = [
        migrations.CreateModel(
            name="RecurringDonation",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                (
                    "amount",
                    models.DecimalField(decimal_places=2, max_digits=10),
                ),
                (
                    "frequency",
                    models.CharField(
                        choices=[("WEEKLY", "Weekly"), ("MONTHLY", "Monthly")],
                        max_length=8,
                    ),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("PENDING_INITIAL_PAYMENT", "Pending initial payment"),
                            ("PENDING_ACCOUNT", "Pending account"),
                            ("ACTIVE", "Active"),
                            ("PROMPT_PENDING", "Payment prompt pending"),
                            ("FAILED", "Failed"),
                            ("CANCELLED", "Cancelled"),
                        ],
                        default="PENDING_INITIAL_PAYMENT",
                        max_length=32,
                    ),
                ),
                ("first_payment_at", models.DateTimeField(blank=True, null=True)),
                ("next_payment_at", models.DateTimeField(blank=True, null=True)),
                ("next_occurrence", models.PositiveIntegerField(default=1)),
                (
                    "resume_token_hash",
                    models.CharField(blank=True, default="", max_length=64),
                ),
                (
                    "resume_token_expires_at",
                    models.DateTimeField(blank=True, null=True),
                ),
                ("reminder_sent_for", models.DateTimeField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "campaign",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="recurring_donations",
                        to="campaigns.campaign",
                    ),
                ),
                (
                    "donor",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="recurring_donations",
                        to="accounts.donor",
                    ),
                ),
                (
                    "initial_donation",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="recurring_commitment",
                        to="campaigns.donation",
                    ),
                ),
                (
                    "pending_donation",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="pending_recurring_plans",
                        to="campaigns.donation",
                    ),
                ),
            ],
            options={
                "indexes": [
                    models.Index(
                        fields=["status", "next_payment_at"],
                        name="camp_rec_status_next_idx",
                    ),
                ],
            },
        ),
        migrations.AddField(
            model_name="donation",
            name="recurring_plan",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="donations",
                to="campaigns.recurringdonation",
            ),
        ),
    ]
