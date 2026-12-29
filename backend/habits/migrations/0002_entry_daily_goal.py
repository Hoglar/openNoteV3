from django.db import migrations, models


def preserve_goals(apps, schema_editor):
    Entry = apps.get_model('habits', 'Entry')
    Habit = apps.get_model('habits', 'Habit')
    db = schema_editor.connection.alias
    goals = Habit.objects.using(db).filter(pk=models.OuterRef('habit_id')).values('goal')
    Entry.objects.using(db).filter(habit__goal__isnull=False).update(daily_goal=models.Subquery(goals))


class Migration(migrations.Migration):
    dependencies = [('habits', '0001_initial')]
    operations = [
        migrations.AddField(
            model_name='entry', name='daily_goal',
            field=models.DecimalField(decimal_places=3, max_digits=12, null=True),
        ),
        migrations.RunPython(preserve_goals, migrations.RunPython.noop),
    ]
