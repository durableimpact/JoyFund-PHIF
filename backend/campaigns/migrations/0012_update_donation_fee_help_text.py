from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("campaigns", "0011_donation_community_donation_country_of_residence_and_more"),
    ]

    operations = [
        migrations.AlterField(
            model_name="donation",
            name="platform_fee_amount",
            field=models.DecimalField(
                decimal_places=2,
                default=0,
                editable=False,
                help_text=(
                    "Platform operations fee calculated from the amount received "
                    "using the active fee policy"
                ),
                max_digits=10,
            ),
        ),
        migrations.AlterField(
            model_name="donation",
            name="net_amount",
            field=models.DecimalField(
                decimal_places=2,
                default=0,
                editable=False,
                help_text=(
                    "Amount allocated to the campaign after payment processing "
                    "and platform fees"
                ),
                max_digits=10,
            ),
        ),
    ]
