import uuid

from django.conf import settings
from django.db import models


class Book(models.Model):
    @classmethod
    def visible(cls):
        return cls.objects.exclude(reports__hidden=True)

    updated_at = models.DateTimeField(auto_now=True)
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=240)
    author = models.CharField(max_length=160)
    pages = models.PositiveIntegerField(null=True)
    isbn = models.CharField(max_length=13, blank=True)
    cover_id = models.PositiveBigIntegerField(null=True)
    identity = models.CharField(max_length=1000, unique=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created', 'id']


class Shelf(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='shelves', on_delete=models.CASCADE)
    book = models.ForeignKey(Book, related_name='shelves', on_delete=models.CASCADE)
    status = models.CharField(max_length=10, choices=[(s, s) for s in ('want', 'reading', 'finished')])
    page_count = models.PositiveIntegerField(null=True)
    rating = models.PositiveSmallIntegerField(null=True)
    review = models.CharField(max_length=1500, blank=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['owner', 'book'], name='unique_shelf_book')]
        ordering = ['-updated', '-id']


class Reading(models.Model):
    shelf = models.ForeignKey(Shelf, related_name='readings', on_delete=models.CASCADE)
    started = models.DateField()
    finished = models.DateField(null=True)
    page = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['-id']
        constraints = [models.UniqueConstraint(fields=['shelf'], condition=models.Q(finished=None),
                                                name='one_active_reading')]
