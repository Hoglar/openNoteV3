from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.exceptions import NotFound

from moderation.models import Report
from .models import Book, Reading
from .serializers import BookSerializer, identity


def locked_visible_book(pk):
    # Check the marker after acquiring the lock, in case another request just hid the book.
    book = get_object_or_404(Book.objects.select_for_update(), pk=pk)
    if book.reports.filter(hidden=True).exists():
        raise NotFound()
    return book


def in_use(book):
    # A point with no remaining topics only remembers its old coordinates.
    return (book.shelves.exists() or book.notes.exists()
            or book.bookpoint_set.filter(placements__isnull=False).exists())


class CatalogueChange(serializers.Serializer):
    action = serializers.ChoiceField(choices=['edit', 'hide', 'delete'])
    version = serializers.DateTimeField()
    fields = BookSerializer(required=False)


def apply_change(book, change):
    if change['action'] == 'delete':
        if in_use(book):
            raise serializers.ValidationError('This book is in use. Hide it instead.')
        book.delete()
        return
    if change['action'] == 'hide':
        book.reports.all().delete()
        Report.objects.create(book=book, hidden=True, reason='admin')
        return

    fields = change.get('fields')
    if not fields:
        raise serializers.ValidationError('Book information is required.')
    if fields['pages'] != book.pages:
        if fields['pages'] and Reading.objects.filter(
                shelf__book=book, finished=None, page__gt=fields['pages']).exists():
            raise serializers.ValidationError('The page count is below a reader’s current page.')
        book.shelves.filter(page_count__isnull=False).update(page_count=None)
    if any(fields[key] != getattr(book, key) for key in ('isbn', 'title', 'author')):
        book.cover_id = None
        transaction.on_commit(lambda: cache.delete(f'book-cover:{book.pk}'))
    book.identity = identity(fields)
    for key, value in fields.items():
        setattr(book, key, value)
    try:
        with transaction.atomic():
            book.save()
    except IntegrityError:
        if Book.objects.exclude(pk=book.pk).filter(identity=book.identity).exists():
            raise serializers.ValidationError('This edition already exists in the catalogue.')
        raise
