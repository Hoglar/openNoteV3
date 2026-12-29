from collections import Counter

from django.db import transaction
from django.db.models import F, Prefetch, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_POST
from rest_framework import permissions, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from books.catalogue import locked_visible_book
from books.models import Book
from easywork.models import Star
from common.api import Pagination, PublicReadOwnerWrite
from .models import Note, Comment
from .serializers import NoteSerializer, NoteSummarySerializer, CommentSerializer


@require_POST
@csrf_protect
def record_view(request, note_id):
    note = Note.visible().filter(pk=note_id)
    readers = note.exclude(owner=request.user) if request.user.is_authenticated else note
    if readers.update(view_count=F('view_count') + 1) or note.exists():
        return HttpResponse(status=204)
    return HttpResponse(status=404)


class NoteViewSet(viewsets.ModelViewSet):
    permission_classes = [PublicReadOwnerWrite]
    pagination_class = Pagination
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = Note.visible().select_related('owner').order_by('-updated_at', 'id')
        if self.action == 'list':
            owner = self.request.query_params.get('owner')
            if owner:
                queryset = queryset.filter(owner_id=serializers.UUIDField().run_validation(owner))
                queryset = queryset.order_by('-pinned', '-updated_at', 'id')
            if self.request.query_params.get('sort') == 'views':
                queryset = queryset.order_by('-view_count', '-updated_at', 'id')
            q = self.request.query_params.get('q', '')[:160]
            queryset = queryset.filter(Q(title__icontains=q) | Q(body__icontains=q))
            for tag in self.request.query_params.getlist('tag')[:10]:
                queryset = queryset.filter(tags__contains=[' '.join(tag.lower().split())])
            if book := self.request.query_params.get('book'):
                queryset = queryset.filter(book__in=Book.visible(), book_id=serializers.UUIDField().run_validation(book))
            if star := self.request.query_params.get('star'):
                queryset = queryset.filter(stars=serializers.UUIDField().run_validation(star))
            return queryset
        # Saving an edit must not overwrite views recorded since the note was fetched.
        return queryset.select_related('book').defer('view_count', 'pinned').prefetch_related(
            Prefetch('stars', queryset=Star.summaries()))

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def topics(self, request):
        rows = Note.visible().filter(owner=request.user).values_list('tags', flat=True)
        counts = Counter(tag for tags in rows.iterator() for tag in tags)
        return Response([tag for tag, _ in counts.most_common(500)])

    @action(detail=True, methods=['post'])
    def pin(self, request, pk=None):
        note = self.get_object()
        if not isinstance(request.data, dict) or not isinstance(request.data.get('pinned'), bool):
            raise serializers.ValidationError('Expected a boolean pinned value.')
        note.pinned = request.data['pinned']
        note.save(update_fields=['pinned'])
        return Response({'pinned': note.pinned})

    def get_serializer_class(self):
        return NoteSummarySerializer if self.action == 'list' else NoteSerializer

    def lock_book(self, serializer):
        if book := serializer.validated_data.get('book'):
            locked_visible_book(book.pk)

    @transaction.atomic
    def perform_create(self, serializer):
        self.lock_book(serializer)
        serializer.save(owner=self.request.user)

    @transaction.atomic
    def perform_update(self, serializer):
        self.lock_book(serializer)
        serializer.save()


class CommentViewSet(viewsets.ModelViewSet):
    serializer_class = CommentSerializer
    permission_classes = [PublicReadOwnerWrite]
    pagination_class = Pagination
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        get_object_or_404(Note.visible(), pk=self.kwargs['note_id'])
        return Comment.visible().filter(note_id=self.kwargs['note_id']).select_related('owner').order_by('created_at', 'id')

    def perform_create(self, serializer):
        note = get_object_or_404(Note.visible(), pk=self.kwargs['note_id'])
        serializer.save(owner=self.request.user, note=note)
