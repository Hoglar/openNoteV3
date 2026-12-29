from datetime import timedelta

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, Throttled
from rest_framework.response import Response

from accounts.models import User
from books.models import Book
from common.api import Pagination
from notes.models import Comment, Note
from .models import Report
from .permissions import Moderator


TARGETS = {'note': Note, 'comment': Comment, 'book': Book}
BOOK_REASONS = ('title', 'author', 'isbn', 'pages', 'book_other')
TEXT_REASONS = ('hate', 'harassment', 'spam', 'inappropriate', 'other')


class Submission(serializers.Serializer):
    kind = serializers.ChoiceField(choices=list(TARGETS))
    target = serializers.UUIDField()
    reason = serializers.CharField(max_length=16)

    def validate(self, data):
        allowed = BOOK_REASONS if data['kind'] == 'book' else TEXT_REASONS
        if data['reason'] not in allowed:
            raise serializers.ValidationError('Choose a valid reason.')
        return data


@api_view(['POST'])
@transaction.atomic
def submit(request):
    if not request.user.display_name:
        raise PermissionDenied()
    form = Submission(data=request.data)
    form.is_valid(raise_exception=True)
    data = form.validated_data
    # Serialize the per-account limit and changes to this item's visibility.
    user = User.objects.select_for_update().get(pk=request.user.pk)
    model = TARGETS[data['kind']]
    item = get_object_or_404(model.objects.select_for_update(), pk=data['target'])
    get_object_or_404(model.visible(), pk=item.pk)
    if model is not Book and item.owner_id == user.pk:
        raise PermissionDenied()
    reports = Report.objects.filter(reporter=user)
    target = {data['kind']: item}
    if reports.filter(**target).exists():
        return Response(status=204)
    if reports.filter(created_at__gte=timezone.now() - timedelta(hours=1)).count() >= 10:
        raise Throttled(detail='Too many open reports. Try again later.')
    Report.objects.create(reporter=user, reason=data['reason'], **target)
    return Response(status=204)


def queue(request, reports):
    pager = Pagination()
    page = pager.paginate_queryset(reports.select_related('note__owner', 'comment__owner', 'book')
                                   .order_by('created_at', 'id'), request)
    rows = []
    for report in page:
        item = report.note or report.comment or report.book
        book = report.book
        rows.append({
            'id': report.pk, 'kind': item._meta.model_name,
            **({'bookId': book.pk} if book else {}),
            'author': book.author if book else item.owner.display_name, 'title': getattr(item, 'title', ''),
            'body': (f"ISBN {book.isbn or '—'} · Pages {book.pages or '—'}" if book else item.body), 'reason': report.reason, 'reported': report.created_at,
            'edited': item.updated_at > report.created_at, 'version': item.updated_at.isoformat(),
        })
    return pager.get_paginated_response(rows)


@api_view(['GET'])
@permission_classes([Moderator])
def review(request):
    return queue(request, Report.objects.filter(hidden=request.query_params.get('status') == 'hidden'))


@api_view(['GET'])
def mine(request):
    return queue(request, Report.objects.filter(Q(note__owner=request.user) | Q(comment__owner=request.user),
                                                hidden=True))


def locked_item(report):
    for kind, model in TARGETS.items():
        if target := getattr(report, kind + '_id'):
            return get_object_or_404(model.objects.select_for_update(), pk=target)


@api_view(['DELETE'])
@transaction.atomic
def remove(request, pk):
    report = get_object_or_404(Report, pk=pk, hidden=True, book=None)
    item = locked_item(report)
    get_object_or_404(Report, pk=pk, hidden=True)
    if item.owner_id != request.user.pk:
        raise PermissionDenied()
    item.delete()
    return Response(status=204)


class Decision(serializers.Serializer):
    action = serializers.ChoiceField(choices=['hide', 'dismiss', 'restore'])
    version = serializers.DateTimeField()


@api_view(['POST'])
@permission_classes([Moderator])
@transaction.atomic
def decide(request, pk):
    form = Decision(data=request.data)
    form.is_valid(raise_exception=True)
    action = form.validated_data['action']
    item = locked_item(get_object_or_404(Report, pk=pk))
    report = get_object_or_404(item.reports, pk=pk, hidden=action == 'restore')
    if item.updated_at != form.validated_data['version']:
        return Response({'detail': 'Content changed. Refresh before reviewing.'}, status=409)
    if action == 'hide':
        item.reports.exclude(pk=pk).delete()
        report.reporter = None
        report.hidden = True
        report.save(update_fields=['reporter', 'hidden'])
    else:
        report.delete()
    return Response(status=204)
