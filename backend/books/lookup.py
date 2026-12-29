import json
import re
from hashlib import sha256
from xml.etree import ElementTree

import requests
from django.core import signing
from django.core.cache import cache
from rest_framework import serializers
from rest_framework.exceptions import Throttled

from .models import Book
from .serializers import isbn13


def fetch(url, params):
    headers = {'User-Agent': 'openNote/1.0 (https://opennote.no)'}
    with requests.get(url, params=params, headers=headers, timeout=(3, 6), stream=True,
                      allow_redirects=False) as response:
        if response.status_code != 200:
            raise ValueError
        data = bytearray()
        for chunk in response.iter_content(16384):
            data.extend(chunk)
            if len(data) > 512000:
                raise ValueError
    return data.decode('utf-8')


def page_count(value):
    return value if type(value) is int and 1 <= value <= 1000000 else None


def openlibrary(query, isbn):
    if isbn:
        key = 'ISBN:' + isbn
        raw = fetch('https://openlibrary.org/api/books', {
            'bibkeys': key, 'format': 'json', 'jscmd': 'data',
        })
        edition = json.loads(raw).get(key)
        if edition and edition.get('title'):
            authors = [author['name'] for author in edition.get('authors', []) if author.get('name')]
            return [{'title': edition['title'], 'author': ', '.join(authors[:3]),
                     'isbn': isbn, 'pages': page_count(edition.get('number_of_pages'))}]

    # Search results group editions. Never assign their median to a specific ISBN.
    raw = fetch('https://openlibrary.org/search.json', {
        'q': 'isbn:' + isbn if isbn else query,
        'fields': 'key,title,author_name,cover_i,number_of_pages_median', 'limit': 8,
    })
    return [{'title': doc['title'], 'author': ', '.join(doc.get('author_name', [])[:3]),
             'isbn': isbn, 'pages': None if isbn else page_count(doc.get('number_of_pages_median')),
             **({} if isbn else {'work': doc.get('key', '').removeprefix('/works/'), 'cover_id': doc.get('cover_i')})}
            for doc in json.loads(raw)['docs'] if doc.get('title')]


def norwegian(query, isbn):
    term = 'dc.identifier=' + isbn if isbn else '"' + re.sub(r'["\\*?]', ' ', query) + '"'
    raw = fetch('https://sru.aja.bs.no/mlnb', {
        'operation': 'searchRetrieve', 'query': term, 'maximumRecords': 8,
    })
    if '<!DOCTYPE' in raw or '<!ENTITY' in raw:
        raise ValueError
    tree = ElementTree.fromstring(raw)
    if tree.find('.//{*}diagnostic') is not None:
        raise ValueError
    results = []
    for record in tree.iterfind('.//{*}record'):
        def field(tag):
            node = record.find(f"{{*}}datafield[@tag='{tag}']/{{*}}subfield[@code='a']")
            return (node.text or '').strip(' /:') if node is not None else ''
        if not field('245'):
            continue
        try:
            identifier = isbn13(field('020'))
        except ValueError:
            identifier = isbn
        count = re.fullmatch(r'(\d+) (?:sider|s\.)', field('300'))
        results.append({'title': field('245'), 'author': field('100') or field('110'),
                        'pages': int(count[1]) if count else None, 'isbn': identifier})
    return results


def lookup(source, query):
    key = 'books:' + source + ':' + sha256(query.encode()).hexdigest()
    results = cache.get(key)
    if results is not None:
        return results
    if not cache.add('lookup:' + source, True, 1):
        raise serializers.ValidationError('Please wait a moment and try again.')
    try:
        isbn = isbn13(query)
    except ValueError:
        isbn = ''
    try:
        results = (openlibrary if source == 'openlibrary' else norwegian)(query, isbn)
    except (requests.RequestException, ValueError, TypeError, KeyError, AttributeError, ElementTree.ParseError):
        raise serializers.ValidationError('Book lookup unavailable. Try again or add manually.')
    cache.set(key, results, 900)
    return results


def cover_match(documents, title, author):
    def normalized(text):
        return ' '.join(re.findall(r'\w+', text.casefold()))

    title, author = normalized(title), normalized(author)
    if not title or not author:
        return None
    for doc in documents:
        cover = doc.get('cover_i')
        if type(cover) is not int or not 0 < cover < 2**53 or normalized(doc.get('title', '')) != title:
            continue
        authors = doc.get('author_name')
        if not isinstance(authors, list) or not all(isinstance(name, str) for name in authors):
            continue
        if author == normalized(', '.join(authors[:3])) or any(author == normalized(name) for name in authors):
            return cover
    return None


def cover_id(book):
    # Only resolve public catalogue metadata. Clients never supply a search or image URL.
    if book.cover_id or book.isbn:
        return book.cover_id
    key = f'book-cover:{book.pk}'
    cached = cache.get(key)
    if cached is not None:
        return cached or None
    if not cache.add('books:cover:busy', True, 12):
        raise Throttled(wait=1)
    try:
        raw = fetch('https://openlibrary.org/search.json', {
            'title': book.title, 'author': book.author, 'fields': 'title,author_name,cover_i', 'limit': 8,
        })
        result = cover_match(json.loads(raw)['docs'], book.title, book.author)
    except (requests.RequestException, ValueError, TypeError, KeyError, AttributeError):
        cache.set(key, 0, 60)
        return None
    finally:
        cache.set('books:cover:busy', True, 1)
    if result is None:
        cache.set(key, 0, 3600)
        return None
    # A concurrent lookup or edition selection may already have supplied an ID.
    if Book.objects.filter(pk=book.pk, cover_id__isnull=True, isbn='',
                           title=book.title, author=book.author).update(cover_id=result):
        return result
    return Book.objects.filter(pk=book.pk).values_list('cover_id', flat=True).first()


def edition_details(entry):
    isbn = ''
    for value in [*entry.get('isbn_13', []), *entry.get('isbn_10', [])]:
        try:
            isbn = isbn13(value)
            break
        except (TypeError, ValueError):
            continue
    title = entry['title'].strip()
    year = re.search(r'\b[12][0-9]{3}\b', entry.get('publish_date', ''))
    cover = next((n for n in entry.get('covers', []) if type(n) is int and 0 < n < 2**53), None)
    return {
        'title': title, 'isbn': isbn, 'pages': page_count(entry.get('number_of_pages')),
        'year': year[0] if year else '', 'publisher': ', '.join(entry.get('publishers', [])[:2]),
        'languages': [lang['key'].removeprefix('/languages/') for lang in entry.get('languages', [])],
        'cover_id': cover,
        'coverToken': signing.dumps([title, isbn, cover], salt='books.edition') if cover else None,
    }


def editions(work, page):
    limit = 20
    offset = (page - 1) * limit
    key = f'books:editions:{work}:{page}'
    cached = cache.get(key)
    if cached is not None:
        return cached
    if not cache.add('books:editions:busy', True, 1):
        raise Throttled(wait=1, detail='Please wait a moment and try again.')
    try:
        data = json.loads(fetch(f'https://openlibrary.org/works/{work}/editions.json',
                                {'limit': limit, 'offset': offset}))
        rows = data['entries']
        result = {'results': [edition_details(row) for row in rows if row.get('title')],
                  'more': bool(rows) and offset + len(rows) < data['size']}
    except (requests.RequestException, ValueError, TypeError, KeyError, AttributeError):
        raise serializers.ValidationError('Editions unavailable. Try again or continue without an edition.')
    cache.set(key, result, 900)
    return result
