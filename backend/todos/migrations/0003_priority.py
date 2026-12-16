from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('todos', '0002_task_checked'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name='task',
            name='position',
            field=models.BigIntegerField(default=0),
        ),
        migrations.RunSQL(
            """
            UPDATE todos_task AS task SET position = ranked.position
            FROM (
                SELECT id, row_number() OVER (PARTITION BY owner_id ORDER BY created_at DESC, id DESC) AS position
                FROM todos_task WHERE NOT completed
            ) AS ranked WHERE task.id = ranked.id
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
        migrations.AddIndex(
            model_name='task',
            index=models.Index(fields=['owner', 'completed', 'position'], name='todos_task_owner_i_4fd3e0_idx'),
        ),
    ]
