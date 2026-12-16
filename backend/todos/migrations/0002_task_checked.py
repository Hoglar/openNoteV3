from django.db import migrations, models


def check_completed(apps, schema_editor):
    task = apps.get_model('todos', 'Task')
    task.objects.using(schema_editor.connection.alias).filter(completed=True).update(checked=True)


class Migration(migrations.Migration):

    dependencies = [
        ('todos', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='task',
            name='checked',
            field=models.BooleanField(default=False),
        ),
        migrations.RunPython(check_completed, migrations.RunPython.noop),
    ]
