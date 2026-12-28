import uuid

from django.conf import settings
from django.db import models


class Note(models.Model):
    @classmethod
    def visible(cls):
        return cls.objects.exclude(reports__hidden=True)

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    title = models.CharField(max_length=160)
    body = models.TextField()
    tags = models.JSONField(default=list)
    pinned = models.BooleanField(default=False)
    view_count = models.PositiveBigIntegerField(default=0, editable=False)
    book = models.ForeignKey('books.Book', null=True, blank=True, related_name='notes', on_delete=models.SET_NULL)
    stars = models.ManyToManyField('easywork.Star', blank=True, related_name='notes')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class Comment(models.Model):
    @classmethod
    def visible(cls):
        return cls.objects.exclude(reports__hidden=True).filter(note__in=Note.visible())

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    note = models.ForeignKey(Note, on_delete=models.CASCADE, related_name='comments')
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
