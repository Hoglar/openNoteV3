from django.db import transaction
from django.db.models import F
from rest_framework.generics import get_object_or_404
from rest_framework import permissions, serializers, viewsets

from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import User
from common.api import Pagination, StrictSerializer
from .models import Task, Subtask


class HasUsername(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and bool(request.user.display_name)


class SubtaskSerializer(StrictSerializer):
    class Meta:
        model = Subtask
        fields = ['id', 'title', 'checked']
        read_only_fields = ['id']

    def validate_title(self, value):
        if len(value.splitlines()) > 1:
            raise serializers.ValidationError('Use a single line for each subtask.')
        return value


class TaskSerializer(StrictSerializer):
    subtasks = SubtaskSerializer(many=True, read_only=True)

    class Meta:
        model = Task
        fields = ['id', 'title', 'checked', 'completed', 'subtasks']
        read_only_fields = ['id', 'completed']

    def update(self, instance, validated_data):
        if instance.completed and validated_data.get('checked') is False:
            validated_data['completed'] = False
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save(update_fields=validated_data.keys())
        return instance

    def validate_title(self, value):
        if len(value.splitlines()) > 1:
            raise serializers.ValidationError('Use a single line for each task.')
        return value


class SelectionSerializer(serializers.Serializer):
    ids = serializers.ListField(child=serializers.UUIDField(), allow_empty=False, max_length=Pagination.page_size)


class MoveSerializer(serializers.Serializer):
    priority = serializers.IntegerField(min_value=1, max_value=2147483647)


class TaskViewSet(viewsets.ModelViewSet):
    permission_classes = [HasUsername]
    serializer_class = TaskSerializer
    pagination_class = Pagination
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        tasks = Task.objects.filter(owner=self.request.user).prefetch_related('subtasks')
        if self.action == 'list':
            status = self.request.query_params.get('status', 'open')
            if status not in ('open', 'completed'):
                raise serializers.ValidationError('Unknown task status.')
            if status == 'open':
                return self.open_tasks().prefetch_related('subtasks')
            return tasks.filter(completed=True)
        return tasks

    def open_tasks(self):
        return Task.objects.filter(owner=self.request.user, completed=False).order_by('position', '-created_at', '-id')

    def lock_list(self):
        # Serialize changes to the same list without blocking other owners.
        User.objects.select_for_update().only('id').get(pk=self.request.user.pk)

    def first_position(self):
        first = self.open_tasks().values_list('position', flat=True).first()
        return first - 1 if first is not None else 0

    @transaction.atomic
    def perform_create(self, serializer):
        self.lock_list()
        serializer.save(owner=self.request.user, position=self.first_position())

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        self.lock_list()
        return super().partial_update(request, *args, **kwargs)

    def perform_update(self, serializer):
        if serializer.instance.completed and serializer.validated_data.get('checked') is False:
            serializer.save(position=self.first_position())
        else:
            serializer.save()

    @transaction.atomic
    def perform_destroy(self, instance):
        self.lock_list()
        instance.delete()

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def move(self, request, pk=None):
        data = MoveSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        self.lock_list()
        tasks = self.open_tasks()
        task = get_object_or_404(tasks, pk=pk)
        # Stored positions may have gaps. The client uses the one-based visible rank.
        offset = data.validated_data['priority'] - 1
        target = tasks.values_list('position', flat=True)[offset:].first()
        if target is None:
            raise serializers.ValidationError('Choose a position within the open list.')
        if target < task.position:
            tasks.filter(position__gte=target, position__lt=task.position).update(position=F('position') + 1)
        elif target > task.position:
            tasks.filter(position__gt=task.position, position__lte=target).update(position=F('position') - 1)
        task.position = target
        task.save(update_fields=['position'])
        return Response(status=204)

    @action(detail=False, methods=['post'])
    @transaction.atomic
    def complete(self, request):
        selection = SelectionSerializer(data=request.data)
        selection.is_valid(raise_exception=True)
        self.lock_list()
        self.get_queryset().filter(
            pk__in=selection.validated_data['ids'], checked=True, completed=False,
        ).update(completed=True)
        return Response(status=204)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def subtasks(self, request, pk=None):
        self.lock_list()
        task = get_object_or_404(Task, owner=request.user, pk=pk)
        item = SubtaskSerializer(data=request.data)
        item.is_valid(raise_exception=True)
        item.save(task=task)
        return Response(TaskSerializer(task).data, status=201)

    @action(detail=True, methods=['patch', 'delete'], url_path=r'subtasks/(?P<item_id>[0-9]+)')
    @transaction.atomic
    def subtask(self, request, pk=None, item_id=None):
        self.lock_list()
        task = get_object_or_404(Task, owner=request.user, pk=pk)
        item = get_object_or_404(task.subtasks, pk=item_id)
        if request.method == 'DELETE':
            item.delete()
        else:
            serializer = SubtaskSerializer(item, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
        return Response(TaskSerializer(task).data)
