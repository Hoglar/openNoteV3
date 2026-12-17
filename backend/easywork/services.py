import hashlib
import json
import secrets

from django.db.models import Max
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from accounts.models import User
from .models import Placement, Practice


def lock_map(user):
    # Serialize map mutations and progress changes for this user in a transaction.
    User.objects.select_for_update().get(pk=user.pk)


def add_to_map(user, star, near=None):
    existing = Placement.objects.filter(owner=user, star=star).first()
    if existing and existing.active:
        return existing
    points = list(Placement.objects.filter(owner=user, active=True).values_list('x', 'y'))
    if len(points) >= 200:
        raise ValidationError('Første versjon støtter inntil 200 stjerner i hvert kart.')
    if existing:
        existing.active = True
        existing.save(update_fields=['active'])
        return existing
    rng = secrets.SystemRandom()
    candidates = [(rng.uniform(6, 94), rng.uniform(8, 92)) for _ in range(80)]
    def clearance(point):
        return min(((point[0]-a)**2 + (point[1]-b)**2 for a, b in points), default=1)

    x, y = max(candidates, key=clearance)
    if near:
        local = [(rng.uniform(max(6, near.x-14), min(94, near.x+14)),
                  rng.uniform(max(8, near.y-14), min(92, near.y+14))) for _ in range(80)]
        best = max(local, key=clearance)
        if clearance(best) >= 8**2:
            x, y = best
    return Placement.objects.create(owner=user, star=star, x=x, y=y)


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
