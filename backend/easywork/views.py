from django.db import transaction
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from accounts.models import User
from books.catalogue import locked_visible_book
from books.models import Book
from common.api import AuthorSerializer, Pagination, PublicReadOwnerWrite
from .models import BookPoint, Star, Placement, Connection, Practice
from .serializers import CreateStarSerializer, StarSerializer, StarSummarySerializer, ConnectionSerializer
from .services import add_to_map, exercise_digest, link_book, lock_map, practice_light


class StarViewSet(viewsets.ModelViewSet):
    permission_classes = [PublicReadOwnerWrite]
    pagination_class = Pagination
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        if self.action == 'list':
            query = self.request.query_params.get('q', '')[:120]
            return Star.summaries().filter(title__icontains=query).order_by('-updated_at', 'id')
        return Star.objects.select_related('owner')

    def get_serializer_class(self):
        if self.action == 'create':
            return CreateStarSerializer
        return StarSummarySerializer if self.action == 'list' else StarSerializer

    @transaction.atomic
    def perform_create(self, serializer):
        lock_map(self.request.user)
        user = self.request.user
        source_id = serializer.validated_data.pop('connect_to', None)
        relation = serializer.validated_data.pop('relation', None)
        if relation and not source_id:
            raise serializers.ValidationError('Velg en stjerne å koble til.')
        near = None
        if source_id:
            near = Placement.objects.select_for_update().filter(owner=user, active=True, star_id=source_id).first()
            if not near:
                raise serializers.ValidationError('Utgangspunktet finnes ikke i kartet ditt.')
        star = serializer.save(owner=user)
        add_to_map(user, star, near)
        if near:
            Connection.link(user, star.id, source_id, relation)

    @action(detail=True, methods=['get', 'post'], permission_classes=[PublicReadOwnerWrite])
    @transaction.atomic
    def practice(self, request, pk=None):
        # Shared stars are public, but progress belongs exclusively to the reader.
        if not request.user.is_authenticated:
            return Response({'detail': 'Logg inn for å se egen øving.'}, status=403)
        star = get_object_or_404(Star, pk=pk)
        lock_map(request.user)
        records = Practice.objects.filter(owner=request.user, star=star)
        if request.method == 'POST':
            serializers.DictField().run_validation(request.data)
            if not Placement.objects.filter(owner=request.user, star=star, active=True).exists():
                raise serializers.ValidationError('Legg stjernen i kartet ditt før du registrerer øving.')
            if request.data == {'reset': True}:
                records.update(done=False)
            else:
                if set(request.data) != {'exercise_id', 'revision'}:
                    raise serializers.ValidationError('Send exercise_id og revision, eller reset.')
                if serializers.DateTimeField().run_validation(request.data['revision']) != star.updated_at:
                    raise serializers.ValidationError('Stjernen er endret siden du åpnet den. Last siden på nytt før du registrerer øvingen.')
                exercise = next((item for item in star.exercises if item['id'] == request.data['exercise_id']), None)
                if not exercise:
                    raise serializers.ValidationError('Oppgaven finnes ikke lenger. Last stjernen på nytt.')
                digest = exercise_digest(exercise)
                record, created = records.get_or_create(owner=request.user, star=star, exercise_id=exercise['id'], defaults={
                    'digest': digest, 'completed_at': timezone.now(),
                })
                if not created and (not record.done or record.digest != digest):
                    record.done, record.digest = True, digest
                    record.repetitions += 1
                    record.completed_at = timezone.now()
                    record.save()
        current = {item['id']: exercise_digest(item) for item in star.exercises}
        return Response({'completed': [r.exercise_id for r in records if r.done and current.get(r.exercise_id) == r.digest],
                         'repetitions': sum(r.repetitions for r in records),
                         'last_practiced': max((r.completed_at for r in records), default=None)})


@api_view(['GET'])
@permission_classes([PublicReadOwnerWrite])
def owners(request):
    queryset = User.objects.filter(placement__active=True).distinct().order_by('display_name', 'id')
    queryset = queryset.filter(display_name__icontains=request.query_params.get('q', '')[:40])
    paginator = Pagination()
    return paginator.get_paginated_response(AuthorSerializer(paginator.paginate_queryset(queryset, request), many=True).data)


def map_books(owner):
    rows = BookPoint.objects.filter(book__in=Book.visible(), owner=owner, placements__active=True, placements__owner=owner).values_list(
        'book_id', 'book__title', 'x', 'y', 'placements__star_id').order_by('id', 'placements__id')
    books = {}
    for book_id, title, x, y, star_id in rows:
        point = books.setdefault(book_id, {'id': book_id, 'title': title, 'x': x, 'y': y, 'topics': []})
        point['topics'].append(star_id)
    return list(books.values())


@api_view(['GET', 'DELETE'])
@permission_classes([IsAuthenticated, PublicReadOwnerWrite])
@transaction.atomic
def book_topics(request, book_id):
    get_object_or_404(Book.visible(), pk=book_id)
    if request.method == 'DELETE':
        lock_map(request.user)
        point = get_object_or_404(BookPoint, owner=request.user, book_id=book_id)
        point.placements.clear()
        return Response(status=204)
    topics = Placement.objects.filter(owner=request.user, active=True, book_points__owner=request.user,
                                      book_points__book_id=book_id).order_by('star__title', 'pk')
    return Response([{'id': pk, 'title': title} for pk, title in topics.values_list('star_id', 'star__title')])


@api_view(['POST', 'DELETE'])
@permission_classes([PublicReadOwnerWrite])
@transaction.atomic
def map_book(request, star_id, book_id):
    lock_map(request.user)
    placement = get_object_or_404(Placement, owner=request.user, star_id=star_id, active=True)
    book = locked_visible_book(book_id)
    if request.method == 'POST':
        link_book(placement, book)
    else:
        point = get_object_or_404(placement.book_points, owner=request.user, book_id=book_id)
        placement.book_points.remove(point)
    return Response(map_books(request.user))


@api_view(['GET', 'POST'])
@permission_classes([PublicReadOwnerWrite])
@transaction.atomic
def sky(request):
    if request.method == 'POST':
        serializers.DictField().run_validation(request.data)
        star_id = serializers.UUIDField().run_validation(request.data.get('star'))
        lock_map(request.user)
        star = get_object_or_404(Star, pk=star_id)
        add_to_map(request.user, star)
        owner = request.user
    else:
        owner_id = request.query_params.get('owner')
        if not owner_id:
            if not request.user.is_authenticated:
                return Response({'owner': None, 'entries': [], 'books': [], 'connections': []})
            owner = request.user
        else:
            owner = get_object_or_404(User, pk=serializers.UUIDField().run_validation(owner_id))
    stars = (Star.summaries().filter(placement__owner=owner, placement__active=True)
             .annotate(x=F('placement__x'), y=F('placement__y')).order_by('placement__id'))
    connections = Connection.objects.filter(owner=owner)
    light = practice_light(owner, [star.pk for star in stars], connections) if request.user == owner else {}
    summary = StarSummarySerializer()
    entries = []
    for star in stars:
        entry = {'star': summary.to_representation(star), 'x': star.x, 'y': star.y}
        if star.pk in light:
            entry['light'] = light[star.pk]
        entries.append(entry)
    return Response({'owner': AuthorSerializer(owner).data, 'entries': entries, 'books': map_books(owner),
                     'connections': ConnectionSerializer(connections, many=True).data})


@api_view(['DELETE'])
@permission_classes([PublicReadOwnerWrite])
@transaction.atomic
def remove_from_sky(request, star_id):
    lock_map(request.user)
    placement = get_object_or_404(Placement, owner=request.user, star_id=star_id, active=True)
    placement.book_points.clear()
    placement.active = False
    placement.save(update_fields=['active'])
    Connection.objects.filter(owner=request.user).filter(Q(source_id=star_id) | Q(target_id=star_id)).delete()
    return Response(status=204)


@api_view(['POST'])
@permission_classes([PublicReadOwnerWrite])
@transaction.atomic
def connect(request):
    serializers.DictField().run_validation(request.data)
    source = serializers.UUIDField().run_validation(request.data.get('source'))
    target = serializers.UUIDField().run_validation(request.data.get('target'))
    lock_map(request.user)
    if source == target or Placement.objects.filter(owner=request.user, active=True, star_id__in=[source, target]).count() != 2:
        raise serializers.ValidationError('Velg to forskjellige stjerner i ditt eget kart.')
    relation = None
    if 'relation' in request.data:
        relation = serializers.ChoiceField(choices=Connection.Relation.choices).run_validation(request.data['relation'])
    connection = Connection.link(request.user, source, target, relation)
    return Response(ConnectionSerializer(connection).data)


@api_view(['DELETE'])
@permission_classes([PublicReadOwnerWrite])
@transaction.atomic
def disconnect(request, pk):
    lock_map(request.user)
    get_object_or_404(Connection, pk=pk, owner=request.user).delete()
    return Response(status=204)
