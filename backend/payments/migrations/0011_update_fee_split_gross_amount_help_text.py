from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("payments", "0010_update_active_fee_policy_to_15_percent"),
    ]

    operations = [
        migrations.AlterField(
            model_name="feesplit",
            name="gross_amount",
            field=models.DecimalField(
                decimal_places=2,
                help_text=(
                    "Amount received from the payment gateway before the "
                    "platform fee is deducted (XAF)."
                ),
                max_digits=10,
            ),
        ),
    ]
