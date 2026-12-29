from datetime import date, timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Prefetch
from rest_framework import permissions, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from common.api import StrictSerializer
from .calendar import days, goal_reached, scheduled, statistics, today
from .models import Habit, Entry


class HabitAccess(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and bool(request.user.display_name)


class HabitSerializer(StrictSerializer):
    weekdays = serializers.ListField(child=serializers.IntegerField(min_value=0, max_value=6),
                                     max_length=7, default=list)
    color = serializers.RegexField(r'^#[0-9a-fA-F]{6}$', required=False)
    start = serializers.DateField(default=today)

    class Meta:
        model = Habit
        fields = ['id', 'name', 'color', 'start', 'kind', 'frequency', 'weekdays', 'target',
                  'unit', 'goal', 'strict']

    def validate(self, data):
        if not date(2000, 1, 1) <= data['start'] <= today():
            raise serializers.ValidationError('Choose a start date between 2000 and today.')
        weekdays = data['weekdays']
        if bool(weekdays) != (data['frequency'] == 'weekdays') or len(set(weekdays)) != len(weekdays):
            raise serializers.ValidationError('Select the weekdays for this schedule.')
        limit = {'weekly': 7, 'monthly': 31}.get(data['frequency'], 1)
        if not 1 <= data.get('target', 1) <= limit:
            raise serializers.ValidationError('Choose a valid number of days.')
        if data['kind'] == 'measure':
            if not data.get('unit'):
                raise serializers.ValidationError('Enter a unit.')
            if data.get('goal') is not None and data['goal'] <= 0:
                raise serializers.ValidationError('Choose a positive goal.')
            if data.get('strict') and not data.get('goal'):
                raise serializers.ValidationError('Automatic completion needs a goal.')
        elif data.get('strict') or data.get('unit') or data.get('goal') is not None:
            raise serializers.ValidationError('Only measured habits support goals and units.')
        return data


class Change(serializers.Serializer):
    date = serializers.DateField()
    operation = serializers.ChoiceField(choices=['mark', 'unmark', 'add', 'set', 'clear'])
    amount = serializers.DecimalField(max_digits=12, decimal_places=3, min_value=Decimal('0'), required=False)


def snapshot(habit, now, year=None):
    result = HabitSerializer(habit).data
    entries = {row.date: row for row in habit.entries.all()}
    if year is None:
        first, last = now - timedelta(days=29), now
    else:
        first, last = date(year, 1, 1), date(year, 12, 31)
        result['stats'] = statistics(habit, entries, now)
    result['days'] = days(habit, entries, first, last, now)
    return result


class HabitViewSet(viewsets.ModelViewSet):
    serializer_class = HabitSerializer
    permission_classes = [HabitAccess]
    http_method_names = ['get', 'post', 'delete', 'head', 'options']

    def get_queryset(self):
        habits = Habit.objects.filter(owner=self.request.user)
        return habits.select_for_update() if self.action in ('record', 'increase_goal') else habits

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def list(self, request):
        now = today()
        recent = Entry.objects.filter(date__gte=now - timedelta(days=29))
        habits = self.get_queryset().prefetch_related(Prefetch('entries', queryset=recent))
        return Response({'today': now, 'habits': [snapshot(h, now) for h in habits]})

    def retrieve(self, request, pk=None):
        habit = self.get_object()
        now = today()
        year = serializers.IntegerField(min_value=habit.start.year, max_value=now.year).run_validation(
            request.query_params.get('year', now.year))
        return Response({'today': now, 'habit': snapshot(habit, now, year)})

    @action(detail=True, methods=['post'], url_path='increase-goal')
    @transaction.atomic
    def increase_goal(self, request, pk=None):
        habit = self.get_object()
        if habit.kind != 'measure' or habit.goal is None:
            raise serializers.ValidationError('This habit has no daily goal.')
        goal = serializers.DecimalField(max_digits=12, decimal_places=3).run_validation(
            request.data.get('goal') if isinstance(request.data, dict) else None)
        if goal <= habit.goal:
            raise serializers.ValidationError('Choose a higher daily goal.')
        habit.goal = goal
        habit.save(update_fields=['goal'])
        habit.entries.filter(date=today()).update(daily_goal=goal)
        return Response(status=204)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def record(self, request, pk=None):
        habit = self.get_object()
        change = Change(data=request.data)
        change.is_valid(raise_exception=True)
        values = change.validated_data
        day, op = values['date'], values['operation']
        if day != today() or not scheduled(habit, day):
            raise serializers.ValidationError('Only today can be changed on a scheduled day (Oslo time).')
        entry, _ = Entry.objects.get_or_create(habit=habit, date=day)
        entry.daily_goal = habit.goal
        if op in ('mark', 'unmark'):
            if habit.strict or goal_reached(habit.goal, entry.amount):
                raise serializers.ValidationError('Completion is determined by the goal.')
            entry.marked = op == 'mark'
        elif op == 'clear':
            entry.marked, entry.amount = False, None
        else:
            if habit.kind != 'measure' or 'amount' not in values:
                raise serializers.ValidationError('Enter a measurement.')
            entry.amount = values['amount'] + ((entry.amount or 0) if op == 'add' else 0)
            if entry.amount >= 1_000_000_000:
                raise serializers.ValidationError('Daily total is too large.')
        if entry.marked or entry.amount is not None:
            entry.save()
        else:
            entry.delete()
        return Response(status=204)
