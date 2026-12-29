import hashlib
import json
import secrets

from django.db.models import Max
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from accounts.models import User
from books.models import Book
from .models import BookPoint, Placement, Practice


def lock_map(user):
    # Serialize map mutations and progress changes for this user in a transaction.
    User.objects.select_for_update().get(pk=user.pk)


def available_map(user):
    points = list(Placement.objects.filter(owner=user, active=True).values_list('x', 'y'))
    books = BookPoint.objects.filter(owner=user, placements__active=True)
    points.extend((x, y) for _, x, y in books.values_list('pk', 'x', 'y').distinct())
    if len(points) >= 200:
        raise ValidationError('Første versjon støtter inntil 200 stjerner i hvert kart.')
    return points


def map_books(owner, star_ids=None):
    filters = {'placements__active': True, 'placements__owner': owner}
    if star_ids is not None:
        filters['placements__star_id__in'] = star_ids
    rows = (BookPoint.objects.filter(book__in=Book.visible(), owner=owner, **filters)
            .values_list('book_id', 'book__title', 'x', 'y', 'placements__star_id')
            .order_by('id', 'placements__id'))
    books = {}
    for book_id, title, x, y, star_id in rows:
        point = books.setdefault(book_id, {'id': book_id, 'title': title, 'x': x, 'y': y, 'topics': []})
        point['topics'].append(star_id)
    return list(books.values())


def link_book(placement, book):
    point = BookPoint.objects.filter(owner=placement.owner, book=book).first()
    if not point:
        x, y = choose_position(available_map(placement.owner), placement, secrets.SystemRandom())
        point = BookPoint.objects.create(owner=placement.owner, book=book, x=x, y=y)
    elif not point.placements.exists():
        available_map(placement.owner)
    point.placements.add(placement)


def add_to_map(user, star, near=None):
    existing = Placement.objects.filter(owner=user, star=star).first()
    if existing and existing.active:
        return existing
    points = available_map(user)
    if existing:
        existing.active = True
        existing.save(update_fields=['active'])
        return existing
    x, y = choose_position(points, near, secrets.SystemRandom())
    return Placement.objects.create(owner=user, star=star, x=x, y=y)


def choose_position(points, near, rng):
    # Distances on the reference 1000 x 650 sky, with coordinates stored as percentages.
    def clearance(x, y):
        return min((((x-a)*10)**2 + ((y-b)*6.5)**2 for a, b in points), default=float('inf'))

    if near:
        for radius in (9, 14, 22, 34, 52):
            for _ in range(64):
                x = rng.uniform(max(6, near.x-radius), min(94, near.x+radius))
                y = rng.uniform(max(8, near.y-radius), min(92, near.y+radius))
                if clearance(x, y) >= 55**2:
                    return x, y

    # Give independent topics room, but avoid always pushing them to the emptiest corner.
    best_distance = -1
    for _ in range(120):
        x, y = rng.uniform(6, 94), rng.uniform(8, 92)
        distance = clearance(x, y)
        if distance >= 140**2:
            return x, y
        if distance > best_distance:
            best_distance, best = distance, (x, y)
    return best


def exercise_digest(exercise):
    return hashlib.sha256(json.dumps(exercise, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def practice_light(owner, star_ids, connections):
    latest = Practice.objects.filter(owner=owner, star_id__in=star_ids).values('star_id').annotate(last=Max('completed_at'))
    now = timezone.now()
    direct = {row['star_id']: 0.5 ** (max(0, (now - row['last']).total_seconds()) / (7 * 86400))
              for row in latest}
    light = direct.copy()
    for edge in connections:
        for a, b in ((edge.source_id, edge.target_id), (edge.target_id, edge.source_id)):
            if a in direct:
                light[b] = max(light.get(b, 0), direct[a] * 0.2)
    return light
