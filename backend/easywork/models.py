import uuid

from django.conf import settings
from django.db import models


class Star(models.Model):
    @classmethod
    def summaries(cls):
        return (cls.objects.select_related('owner')
                .only('id', 'title', 'updated_at', 'owner__id', 'owner__display_name')
                .annotate(exercise_count=models.Func('exercises', function='jsonb_array_length',
                                                     output_field=models.IntegerField())))

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    title = models.CharField(max_length=120)
    theory = models.TextField()
    exercises = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class Placement(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    star = models.ForeignKey(Star, on_delete=models.CASCADE)
    x = models.FloatField()
    y = models.FloatField()
    active = models.BooleanField(default=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['owner', 'star'], name='unique_map_star')]


class BookPoint(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    book = models.ForeignKey('books.Book', on_delete=models.CASCADE)
    placements = models.ManyToManyField(Placement, related_name='book_points')
    x = models.FloatField()
    y = models.FloatField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=['owner', 'book'], name='unique_map_book')]


class Connection(models.Model):
    class Relation(models.TextChoices):
        RELATED = 'related'
        BUILDS_ON = 'builds_on'
        FOUNDATION_FOR = 'foundation_for'

    relation = models.CharField(max_length=14, choices=Relation.choices, default=Relation.RELATED)

    @classmethod
    def link(cls, owner, source, target, relation=None):
        if source > target:
            source, target = target, source
            relation = {cls.Relation.BUILDS_ON: cls.Relation.FOUNDATION_FOR,
                        cls.Relation.FOUNDATION_FOR: cls.Relation.BUILDS_ON}.get(relation, relation)
        key = dict(owner=owner, source_id=source, target_id=target)
        if relation is None:
            # Older clients may repeat a connect request without setting a direction.
            return cls.objects.get_or_create(**key)[0]
        return cls.objects.update_or_create(**key, defaults={'relation': relation})[0]

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    source = models.ForeignKey(Star, on_delete=models.CASCADE, related_name='+')
    target = models.ForeignKey(Star, on_delete=models.CASCADE, related_name='+')

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['owner', 'source', 'target'], name='unique_map_connection'),
            models.CheckConstraint(condition=models.Q(source__lt=models.F('target')), name='ordered_connection'),
        ]


class Practice(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    star = models.ForeignKey(Star, on_delete=models.CASCADE)
    exercise_id = models.CharField(max_length=64)
    digest = models.CharField(max_length=64)
    done = models.BooleanField(default=True)
    repetitions = models.PositiveIntegerField(default=1)
    completed_at = models.DateTimeField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=['owner', 'star', 'exercise_id'], name='unique_exercise_progress')]
