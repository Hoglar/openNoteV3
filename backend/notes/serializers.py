import re

from django.utils.text import Truncator
from rest_framework import serializers

from common.api import AuthorSerializer, StrictSerializer
from books.models import Book
from books.serializers import BookSerializer
from easywork.models import Star
from easywork.serializers import StarSummarySerializer
from .models import Note, Comment


class NoteSerializer(StrictSerializer):
    book = serializers.SerializerMethodField()
    book_id = serializers.PrimaryKeyRelatedField(source='book', pk_field=serializers.UUIDField(), queryset=Book.visible(), write_only=True, required=False, allow_null=True)
    owner = AuthorSerializer(read_only=True)
    title = serializers.CharField(max_length=160)
    body = serializers.CharField(max_length=50000)
    tags = serializers.ListField(child=serializers.CharField(max_length=40), max_length=10, default=list)
    star_ids = serializers.PrimaryKeyRelatedField(source='stars', queryset=Star.objects.all(), many=True, write_only=True, required=False)
    stars = StarSummarySerializer(many=True, read_only=True)

    def get_book(self, note):
        if note.book_id and Book.visible().filter(pk=note.book_id).exists():
            return BookSerializer(note.book).data
        return None

    def validate(self, data):
        if self.instance and self.instance.book_id and data.get('book', False) is None:
            if not Book.visible().filter(pk=self.instance.book_id).exists():
                data.pop('book')
        return data

    def validate_tags(self, values):
        return list(dict.fromkeys(' '.join(value.lower().split()) for value in values))

    def validate_star_ids(self, values):
        if len(values) > 10:
            raise serializers.ValidationError('Et notat kan kobles til høyst 10 stjerner.')
        return values

    class Meta:
        model = Note
        fields = ['id', 'owner', 'title', 'body', 'tags', 'pinned', 'stars', 'star_ids', 'book', 'book_id', 'created_at', 'updated_at']
        read_only_fields = ['pinned', 'id', 'created_at', 'updated_at']


class NoteSummarySerializer(serializers.ModelSerializer):
    owner = AuthorSerializer(read_only=True)
    excerpt = serializers.SerializerMethodField()

    def get_excerpt(self, note):
        # Keep the preview small and strip common Markdown without rendering HTML.
        text = note.body[:1000]
        text = re.sub(r'^ *(?:#{1,6}|>|[-+*]|\d+\.) +|^```[^\n]*', '', text, flags=re.M)
        text = re.sub(r'!?\[([^\]]*)\]\([^)]*\)', r'\1', text)
        text = re.sub(r'(`+|\*{1,3}|__|~~|[$]{1,2})(.+?)\1', r'\2', text, flags=re.S)
        return Truncator(' '.join(text.split())).chars(300)

    class Meta:
        model = Note
        fields = ['id', 'owner', 'title', 'excerpt', 'tags', 'updated_at', 'view_count', 'pinned']


class CommentSerializer(StrictSerializer):
    owner = AuthorSerializer(read_only=True)
    body = serializers.CharField(max_length=10000)

    class Meta:
        model = Comment
        fields = ['id', 'owner', 'body', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']
