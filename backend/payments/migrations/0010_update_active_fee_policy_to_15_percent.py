from decimal import Decimal

from django.db import migrations


def update_active_fee_policy(apps, schema_editor):
    FeePolicy = apps.get_model("payments", "FeePolicy")
    database = schema_editor.connection.alias
    FeePolicy.objects.using(database).filter(is_active=True).update(
        platform_fee_percentage=Decimal("15.00"),
        escrow_fee_percentage=Decimal("85.00"),
    )


class Migration(migrations.Migration):

    dependencies = [
        ("payments", "0009_account_name_unique"),
    ]

    operations = [
        migrations.RunPython(
            update_active_fee_policy,
            migrations.RunPython.noop,
        ),
    ]
