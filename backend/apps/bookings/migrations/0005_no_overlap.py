from django.db import migrations


def install(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute("CREATE EXTENSION IF NOT EXISTS btree_gist")
        schema_editor.execute("""ALTER TABLE bookings ADD CONSTRAINT booking_no_overlap
            EXCLUDE USING gist (property_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
            WHERE (status IN ('PENDING','CONFIRMED'))""")


def remove(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute("ALTER TABLE bookings DROP CONSTRAINT booking_no_overlap")


class Migration(migrations.Migration):
    dependencies = [("bookings", "0004_booking_payment_intent_id_and_more")]
    operations = [migrations.RunPython(install, remove)]
