from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('moderation', '0001_initial')]
    operations = [
        migrations.CreateModel(
            name='DailyTraffic',
            fields=[
                ('day', models.DateField(primary_key=True, serialize=False)),
                ('openings', models.PositiveBigIntegerField(default=0)),
                ('navigations', models.PositiveBigIntegerField(default=0)),
            ],
        ),
    ]
