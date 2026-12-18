from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("campaigns", "0015_campaign_initial_donation_gate"),
    ]

    operations = [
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
                    ("individual", "Individual donation"),
                ],
                max_length=16,
                null=True,
            ),
        ),
    ]
