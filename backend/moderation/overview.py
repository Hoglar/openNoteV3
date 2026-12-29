from datetime import datetime, time, timedelta, timezone
from pathlib import Path
from shutil import disk_usage
from zoneinfo import ZoneInfo

from django.db import connection
from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils.timezone import now
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_POST
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import User
from books.models import Book
from easywork.models import Star
from habits.models import Habit
from notes.models import Comment, Note
from todos.models import Task
from .models import DailyTraffic
from .permissions import Moderator

OSLO = ZoneInfo('Europe/Oslo')
BACKUP_MARKER = Path('/run/opennote-backup/last-success')


@require_POST
@csrf_protect
def count_traffic(request, navigation):
    # One atomic increment per request, including simultaneous first visits.
    with connection.cursor() as cursor:
        cursor.execute("""
            INSERT INTO moderation_dailytraffic (day, openings, navigations)
            VALUES (%s, %s, %s)
            ON CONFLICT (day) DO UPDATE SET
              openings = moderation_dailytraffic.openings + EXCLUDED.openings,
              navigations = moderation_dailytraffic.navigations + EXCLUDED.navigations
        """, [now().astimezone(OSLO).date(), int(not navigation), int(navigation)])
    return HttpResponse(status=204)


def traffic_series(dates):
    first = DailyTraffic.objects.order_by('day').values_list('day', flat=True).first()
    rows = DailyTraffic.objects.filter(day__range=(dates[0], dates[-1])).in_bulk()
    return [{'date': day, 'openings': rows[day].openings if day in rows else 0,
             'navigations': rows[day].navigations if day in rows else 0}
            for day in dates if first and day >= first]


@never_cache
@api_view(['GET'])
@permission_classes([Moderator])
def dashboard(request):
    checked = now()
    first = checked.astimezone(OSLO).date() - timedelta(days=29)
    joined = (User.objects.filter(date_joined__gte=datetime.combine(first, time.min, OSLO),
                                  date_joined__lte=checked)
              .values(day=TruncDate('date_joined', tzinfo=OSLO)).annotate(total=Count('pk')))
    counts = {row['day']: row['total'] for row in joined}
    dates = [first + timedelta(days=i) for i in range(30)]
    return Response({
        'checked': checked,
        'accounts': User.objects.count(),
        'traffic': traffic_series(dates),
        'growth': [{'date': day, 'count': counts.get(day, 0)} for day in dates],
        **Note.visible().aggregate(notes=Count('pk'), views=Sum('view_count', default=0)),
        'comments': Comment.visible().count(),
        **Star.summaries().aggregate(stars=Count('pk'), exercises=Sum('exercise_count', default=0)),
        'books': Book.visible().count(),
        'habits': Habit.objects.count(),
        'tasks': Task.objects.count(),
    })


def memory_usage():
    values = {}
    for line in Path('/proc/meminfo').read_text().splitlines():
        key, _, rest = line.partition(':')
        if key in ('MemTotal', 'MemAvailable'):
            values[key] = int(rest.split()[0]) * 1024
    return {'total': values['MemTotal'], 'used': values['MemTotal'] - values['MemAvailable']}


def filesystem():
    usage = disk_usage('/')
    return {'total': usage.total, 'used': usage.used}


def optional(read):
    try:
        return read()
    except (OSError, ValueError, KeyError, IndexError, OverflowError):
        return None


@never_cache
@api_view(['GET'])
@permission_classes([Moderator])
def system(request):
    with connection.cursor() as cursor:
        cursor.execute('SELECT pg_database_size(current_database())')
        size, = cursor.fetchone()
    backup = optional(lambda: datetime.fromtimestamp(BACKUP_MARKER.stat().st_mtime, timezone.utc))
    checked = now()
    return Response({
        'checked': checked,
        'databaseBytes': size,
        'memory': optional(memory_usage),
        'disk': optional(filesystem),
        'uptimeSeconds': optional(lambda: int(float(Path('/proc/uptime').read_text().split()[0]))),
        'backup': backup if backup and backup <= checked else None,
    })
