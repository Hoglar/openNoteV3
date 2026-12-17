from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [('notes', '0001_initial')]

    operations = [
        migrations.AddField(
            model_name='note',
            name='view_count',
            field=models.PositiveBigIntegerField(default=0, editable=False),
        ),
    ]
