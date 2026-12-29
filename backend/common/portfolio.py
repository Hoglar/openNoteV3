from django.db.models import Count, Value, Window
from django.db.models.functions import Lower
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from accounts.models import User
from books.models import Book, Shelf
from common.api import AuthorSerializer
from easywork.models import Connection, Placement, Star
from easywork.services import map_books
from notes.models import Note
from notes.serializers import NoteSummarySerializer


@api_view(['GET'])
@permission_classes([AllowAny])
def public_profile(request):
    users = User.objects.filter(is_active=True).exclude(display_name='')
    if 'id' in request.query_params:
        pk = serializers.UUIDField().run_validation(request.query_params['id'])
        user = get_object_or_404(users, pk=pk)
    else:
        name = serializers.CharField(max_length=40).run_validation(request.query_params.get('name'))
        user = get_object_or_404(users.alias(username_key=Lower('display_name')),
                                 username_key=Lower(Value(name)))
    result = dict(AuthorSerializer(user).data)
    if request.query_params.get('overview') == '1':
        result['overview'] = overview(user)
    return Response(result)


@api_view(['GET'])
@permission_classes([AllowAny])
def portfolio(request, pk):
    user = get_object_or_404(User.objects.exclude(display_name=''), pk=pk, is_active=True)
    return Response(overview(user))


def overview(user):
    notes = Note.visible().filter(owner=user).order_by('-updated_at', 'id')
    # Count before LIMIT, and fall back to recent notes only if none are pinned.
    preview = list(notes.select_related('owner').annotate(total=Window(Count('*')))
                   .order_by('-pinned', '-updated_at', 'id')[:3])
    featured = [note for note in preview if note.pinned]
    shelf = Shelf.objects.filter(owner=user, book__in=Book.visible())
    placements = Placement.objects.filter(owner=user, active=True)
    stars = list(placements.annotate(total=Window(Count('*'))).order_by('id')
                 .values('star_id', 'star__title', 'x', 'y', 'total')[:40])
    ids = [s['star_id'] for s in stars]
    edges = Connection.objects.filter(owner=user, source_id__in=ids, target_id__in=ids)

    points = [{'id': s['star_id'], 'title': s['star__title'], 'x': s['x'], 'y': s['y']} for s in stars]
    links = list(edges.values_list('source_id', 'target_id'))
    for book in map_books(user, ids):
        key = f"book-{book['id']}"
        points.append({'id': key, 'bookId': book['id'], 'title': book['title'], 'x': book['x'], 'y': book['y']})
        links.extend((topic, key) for topic in book['topics'])

    # Latest public edits, one entry per item. No reading sessions or practice data.
    activity = []
    for kind, rows, fields in [
        ('note', notes, ('id', 'title', 'updated_at')),
        ('star', Star.objects.filter(owner=user).order_by('-updated_at', 'id'), ('id', 'title', 'updated_at')),
        ('book', shelf, ('book_id', 'book__title', 'updated')),
    ]:
        activity.extend({'kind': kind, 'id': key, 'title': title, 'updated': updated}
                        for key, title, updated in rows.values_list(*fields)[:5])
    activity.sort(key=lambda row: row['updated'], reverse=True)
    return {
        'bio': user.bio,
        'counts': {'notes': preview[0].total if preview else 0,
                   'stars': stars[0]['total'] if stars else 0, 'books': shelf.count()},
        'notes': NoteSummarySerializer(featured or preview, many=True).data,
        'stars': points,
        'edges': links,
        'reading': [{'id': row.book_id, 'title': row.book.title, 'author': row.book.author, 'isbn': row.book.isbn,
                     'cover_id': row.book.cover_id}
                    for row in shelf.filter(status='reading').select_related('book')[:3]],
        'activity': activity[:5],
    }
