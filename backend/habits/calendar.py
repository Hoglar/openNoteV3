from calendar import monthrange
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone


def today():
    return timezone.localdate(timezone=ZoneInfo('Europe/Oslo'))


def scheduled(habit, day):
    return day >= habit.start and (habit.frequency != 'weekdays' or day.weekday() in habit.weekdays)


def goal_reached(goal, amount):
    return goal is not None and amount is not None and amount >= goal


def status(habit, day, now, entry):
    if day > now or not scheduled(habit, day):
        return 'off'
    if entry and entry.rest:
        return 'rest'
    marked = entry and entry.marked
    if habit.kind == 'avoid':
        if marked:
            return 'slip'
        return 'done' if day < now else 'pending'
    amount = entry.amount if entry else None
    goal = entry.daily_goal if entry else None
    if goal_reached(goal, amount):
        return 'reached' if day == now else 'done'
    if marked and not habit.strict:
        if goal is not None and day == now:
            return 'marked'
        return 'done'
    return 'recorded' if amount is not None else 'empty'


def days(habit, entries, first, last, now, goals=None):
    goals = goals or {}
    previous = max((date for date in goals if date < first), default=None)
    goal = goals.get(previous)
    result = []
    for i in range((last - first).days + 1):
        day = first + timedelta(days=i)
        goal = goals.get(day, goal)
        entry = entries.get(day)
        result.append({'date': day, 'status': status(habit, day, now, entry),
                       'amount': entry.amount if entry else None,
                       'goal': entry.daily_goal if entry else goal if habit.start <= day <= now else None})
    return result


def period_end(day, frequency):
    if frequency == 'weekly':
        return day + timedelta(days=6-day.weekday())
    if frequency == 'monthly':
        return day.replace(day=monthrange(day.year, day.month)[1])
    return day


def statistics(habit, entries, now):
    streak = best = completed = counted = wins = 0
    day = habit.start
    while day <= now:
        if not scheduled(habit, day):
            day += timedelta(days=1)
            continue
        end = period_end(day, habit.frequency)
        available = (end-day).days + 1
        hits = 0
        while day <= min(now, end):
            state = status(habit, day, now, entries.get(day))
            available -= state == 'rest'
            hits += state == 'done'
            day += timedelta(days=1)
        if not available:
            continue
        target = min(habit.target, available)
        completed += hits
        if hits >= target or end < now:
            counted += 1
            if hits >= target:
                wins += 1
                streak += 1
                best = max(best, streak)
            else:
                streak = 0
    return {'current': streak, 'best': best, 'completed': completed,
            'rate': round(100 * wins / counted, 1) if counted else None}
