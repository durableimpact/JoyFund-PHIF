from django.db import migrations, models


def rename_other_to_family(apps, schema_editor):
    Donation = apps.get_model("campaigns", "Donation")

    Donation.objects.filter(
        community="other"
    ).update(
        community="family"
    )


def reverse_family_to_other(apps, schema_editor):
    Donation = apps.get_model("campaigns", "Donation")

    Donation.objects.filter(
        community="family"
    ).update(
        community="other"
    )


class Migration(migrations.Migration):

    dependencies = [
        ("campaigns", "0013_recurring_donations"),
    ]

    operations = [
        migrations.RunPython(
            rename_other_to_family,
            reverse_family_to_other,
        ),
        migrations.AlterField(
            model_name="donation",
            name="community",
            field=models.CharField(
                blank=True,
                choices=[
                    ("diaspora", "Diaspora Community"),
                    ("corporate", "Corporate Group"),
                    ("alumni", "Alumni Community"),
                    ("muslim", "Muslim Community"),
                    ("christian", "Christian Community"),
                    ("family", "Family & Community"),
                ],
                max_length=16,
                null=True,
            ),
        ),
    ]
