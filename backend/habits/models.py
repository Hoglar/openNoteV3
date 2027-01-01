import uuid
from django.conf import settings
from django.db import models


class Habit(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    name = models.CharField(max_length=100)
    color = models.CharField(max_length=7, default='#62cfca')
    start = models.DateField()
    kind = models.CharField(max_length=10, choices=[(s, s) for s in ('check', 'measure', 'avoid')])
    unit = models.CharField(max_length=24, blank=True)
    goal = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)
    strict = models.BooleanField(default=False)
    frequency = models.CharField(max_length=10, choices=[(s, s) for s in ('daily', 'weekdays', 'weekly', 'monthly')])
    weekdays = models.JSONField(default=list, blank=True)
    target = models.PositiveSmallIntegerField(default=1)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created', 'id']


class Entry(models.Model):
    habit = models.ForeignKey(Habit, related_name='entries', on_delete=models.CASCADE)
    date = models.DateField()
    daily_goal = models.DecimalField(max_digits=12, decimal_places=3, null=True)
    rest = models.BooleanField(default=False)
    marked = models.BooleanField(default=False)
    amount = models.DecimalField(max_digits=12, decimal_places=3, null=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['habit', 'date'], name='unique_habit_day')]


class GoalChange(models.Model):
    habit = models.ForeignKey(Habit, related_name='goals', on_delete=models.CASCADE)
    date = models.DateField()
    goal = models.DecimalField(max_digits=12, decimal_places=3)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['habit', 'date'], name='unique_goal_day')]
