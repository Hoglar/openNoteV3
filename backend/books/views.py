from zoneinfo import ZoneInfo

from django.core import signing
from django.db import transaction
from django.db.models import Avg, Count, Q
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response

from accounts.models import User
from common.api import AuthorSerializer, Pagination, PublicReadOwnerWrite
from moderation.permissions import Moderator, is_moderator
from .catalogue import CatalogueChange, apply_change, in_use, locked_visible_book
from .models import Book, Reading, Shelf
from .serializers import BookSerializer, OpinionSerializer, ShelfSerializer, identity, isbn13
from .lookup import cover_id, editions, lookup


def search(query):
    query = query.strip()[:240]
    try:
        return Q(isbn=isbn13(query))
    except ValueError:
        return Q(title__icontains=query) | Q(author__icontains=query)


def today():
    return timezone.localdate(timezone=ZoneInfo('Europe/Oslo'))


def start(shelf):
    finished = shelf.status == 'finished'
    day = today()
    Reading.objects.create(shelf=shelf, started=day, finished=day if finished else None,
                           page=(shelf.page_count or shelf.book.pages or 0) if finished else 0)


def set_status(shelf, status, latest):
    # The shelf can move to the wishlist without closing the current reading.
    shelf.status = status
    shelf.save()
    if status == 'reading' and (not latest or latest.finished):
        start(shelf)
    elif status == 'finished':
        if not latest:
            start(shelf)
        elif not latest.finished:
            latest.finished = today()
            latest.page = shelf.page_count or shelf.book.pages or latest.page
            latest.save()


def add(owner, book, status):
    state = serializers.ChoiceField(choices=['want', 'reading', 'finished']).run_validation(status)
    shelf, created = Shelf.objects.get_or_create(owner=owner, book=book, defaults={'status': state})
    if created and state != 'want':
        start(shelf)
    return Response(ShelfSerializer(shelf).data, status=201 if created else 200)


def shelves():
    return Shelf.objects.filter(book__in=Book.visible()).select_related('book', 'owner').prefetch_related('readings')


class BookViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = BookSerializer
    permission_classes = [PublicReadOwnerWrite]
    pagination_class = Pagination

    def get_queryset(self):
        books = Book.visible()
        if self.action == 'list':
            books = books.filter(search(self.request.query_params.get('q', '')))
        return books

    def page_of(self, queryset, serializer, **extra):
        page = self.paginate_queryset(queryset)
        response = self.get_paginated_response(serializer(page, many=True).data)
        response.data.update(extra)
        return response

    @action(detail=True)
    def cover(self, request, pk=None):
        return Response({"coverId": cover_id(self.get_object())})

    def retrieve(self, request, pk=None):
        book = self.get_object()
        rows = shelves().filter(book=book)
        stats = rows.aggregate(average=Avg('rating'), ratings=Count('rating'),
                               reading=Count('id', filter=Q(status='reading')))
        stats['finished'] = rows.filter(readings__finished__isnull=False).distinct().count()
        stats['notes'] = book.notes.exclude(reports__hidden=True).count()
        mine = rows.filter(owner=request.user).first() if request.user.is_authenticated else None
        if is_moderator(request.user):
            stats['management'] = {'version': book.updated_at.isoformat(), 'inUse': in_use(book)}
        return Response({**BookSerializer(book).data, **stats, 'mine': ShelfSerializer(mine).data if mine else None})

    @action(detail=True, methods=['post'], permission_classes=[Moderator])
    @transaction.atomic
    def manage(self, request, pk=None):
        form = CatalogueChange(data=request.data)
        form.is_valid(raise_exception=True)
        book = locked_visible_book(pk)
        if form.validated_data['version'] != book.updated_at:
            return Response(status=409)
        apply_change(book, form.validated_data)
        return Response(status=204)

    @action(detail=False)
    def readers(self, request):
        owners = User.objects.filter(shelves__book__in=Book.visible(),
                                     display_name__icontains=request.query_params.get('q', '')[:40])
        return self.page_of(owners.distinct().order_by('display_name', 'id'), AuthorSerializer)

    @action(detail=False)
    def library(self, request):
        user_id = serializers.UUIDField().run_validation(request.query_params.get('owner'))
        owner = get_object_or_404(User, pk=user_id)
        rows = shelves().filter(owner=owner)
        if status := request.query_params.get('status'):
            rows = rows.filter(status=status)
        if q := request.query_params.get('q'):
            rows = rows.filter(book__in=Book.objects.filter(search(q)))
        return self.page_of(rows, ShelfSerializer, owner=AuthorSerializer(owner).data)

    @action(detail=True)
    def community(self, request, pk=None):
        return self.page_of(shelves().filter(book=self.get_object()), ShelfSerializer)

    @action(detail=False, methods=['post'])
    def lookup(self, request):
        data = serializers.DictField().run_validation(request.data)
        source = serializers.ChoiceField(choices=['openlibrary', 'biblioteksentralen']).run_validation(data.get('source'))
        query = serializers.CharField(max_length=160, min_length=2).run_validation(data.get('query'))
        return Response(lookup(source, query))

    @action(detail=False, methods=['post'])
    def editions(self, request):
        data = serializers.DictField().run_validation(request.data)
        work = serializers.RegexField(r'^OL[0-9]{1,14}W$').run_validation(data.get('work'))
        page = serializers.IntegerField(min_value=1, max_value=10000).run_validation(data.get('page', 1))
        return Response(editions(work, page))

    @transaction.atomic
    def create(self, request):
        data = serializers.DictField().run_validation(request.data)
        status = data.pop('status', 'reading')
        token = data.pop('coverToken', None)
        serializer = BookSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        fields = serializer.validated_data
        if token:
            token = serializers.CharField(max_length=4096).run_validation(token)
            try:
                title, isbn, cover = signing.loads(token, salt='books.edition')
            except signing.BadSignature:
                raise serializers.ValidationError('Invalid edition. Please select the edition again.')
            if (title, isbn) == (fields['title'], fields['isbn']):
                fields['cover_id'] = cover
        book, created = Book.objects.select_for_update().get_or_create(identity=identity(fields), defaults=fields)
        if not created and book.reports.filter(hidden=True).exists():
            raise serializers.ValidationError('This edition is unavailable.')
        if not created and book.isbn and any(fields[k] != getattr(book, k) for k in ('title', 'author', 'pages')):
            raise serializers.ValidationError('This ISBN already exists. Search the catalogue by ISBN to select it.')
        return add(request.user, book, status)

    @action(detail=True, methods=['post', 'patch', 'delete'])
    @transaction.atomic
    def shelf(self, request, pk=None):
        book = locked_visible_book(pk)
        data = serializers.DictField().run_validation(request.data)
        if request.method == 'POST':
            return add(request.user, book, data.get('status', 'want'))
        row = get_object_or_404(Shelf.objects.select_for_update(), owner=request.user, book=book)
        if request.method == 'DELETE':
            row.delete()
            return Response(status=204)
        op = data.pop('action', None)
        if op == 'opinion':
            serializer = OpinionSerializer(row, data=data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
        elif op == 'status':
            target = serializers.ChoiceField(choices=['want', 'reading', 'finished']).run_validation(data.get('status'))
            latest = row.readings.first()
            if data.get('previous') != row.status or data.get('reading') != (latest.pk if latest else None):
                return Response(status=409)
            set_status(row, target, latest)
        elif op == 'start' and row.status in ('want', 'finished'):
            set_status(row, 'reading', row.readings.first())
        elif op in ('progress', 'finish') and row.status == 'reading':
            reading_id = serializers.IntegerField(min_value=1, max_value=2**63-1).run_validation(data.get('reading'))
            reading = get_object_or_404(row.readings, pk=reading_id, finished=None)
            if op == 'finish':
                set_status(row, 'finished', reading)
            else:
                reading.page = serializers.IntegerField(min_value=0, max_value=row.page_count or book.pages or 1000000).run_validation(data.get('page'))
                reading.save()
                row.save()
        else:
            raise serializers.ValidationError('Check the reading status and reload the book.')
        return Response(ShelfSerializer(row).data)
