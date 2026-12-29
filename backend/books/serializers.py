import json
import re
from unicodedata import normalize

from rest_framework import serializers

from common.api import AuthorSerializer, StrictSerializer
from .models import Book, Reading, Shelf


def isbn13(value):
    digits = re.sub(r'[\s-]', '', value).upper()
    if re.fullmatch('[0-9]{9}[0-9X]', digits):
        if sum((10-i) * (10 if c == 'X' else int(c)) for i, c in enumerate(digits)) % 11:
            raise ValueError
        digits = '978' + digits[:9]
    elif not re.fullmatch('97[89][0-9]{10}', digits):
        raise ValueError
    check = str(-sum(int(c) * (1 if i % 2 == 0 else 3) for i, c in enumerate(digits[:12])) % 10)
    if len(digits) == 13 and digits[-1] != check:
        raise ValueError
    return digits[:12] + check


def identity(data):
    if data.get('isbn'):
        return data['isbn']
    title, author = (normalize('NFC', ' '.join(data[key].split()).lower()) for key in ('title', 'author'))
    return json.dumps([title, author, data.get('pages')], ensure_ascii=False)


class BookSerializer(StrictSerializer):
    isbn = serializers.CharField(max_length=32, allow_blank=True, default='')
    pages = serializers.IntegerField(min_value=1, max_value=1000000, allow_null=True, default=None)

    def validate_isbn(self, value):
        try:
            return isbn13(value) if value else ''
        except ValueError:
            raise serializers.ValidationError('Check the ISBN or leave it blank.')

    class Meta:
        model = Book
        fields = ['id', 'title', 'author', 'pages', 'isbn', 'cover_id']
        read_only_fields = ['cover_id']


class ReadingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Reading
        fields = ['id', 'started', 'finished', 'page']


class ShelfSerializer(serializers.ModelSerializer):
    owner = AuthorSerializer(read_only=True)
    book = BookSerializer(read_only=True)
    readings = ReadingSerializer(many=True, read_only=True)

    class Meta:
        model = Shelf
        fields = ['owner', 'book', 'page_count', 'status', 'rating', 'review', 'readings']


class OpinionSerializer(StrictSerializer):
    rating = serializers.IntegerField(min_value=1, max_value=5, allow_null=True, default=None)
    review = serializers.CharField(max_length=1500, allow_blank=True, default='')

    class Meta:
        model = Shelf
        fields = ['review', 'rating']
