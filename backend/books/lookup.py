import json
import re
from hashlib import sha256
from xml.etree import ElementTree

import requests
from django.core.cache import cache
from rest_framework import serializers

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


def openlibrary(query, isbn):
    raw = fetch('https://openlibrary.org/search.json', {
        'q': 'isbn:' + isbn if isbn else query, 'fields': 'title,author_name', 'limit': 8,
    })
    return [{'title': doc['title'], 'author': ', '.join(doc.get('author_name', [])[:3]),
             'isbn': isbn, 'pages': None} for doc in json.loads(raw)['docs'] if doc.get('title')]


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
