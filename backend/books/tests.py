from unittest.mock import patch
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from .models import Book, Shelf
from .lookup import norwegian, openlibrary


class BooksTests(TestCase):
    def setUp(self):
        self.a = User.objects.create_user(display_name='Ada')
        self.b = User.objects.create_user(display_name='Linus')
        self.client = APIClient()
        self.client.force_authenticate(self.a)
        self.base = '/api/books/'
        self.payload = {'title': 'A book', 'author': 'An author', 'pages': 300}
        response = self.client.post(self.base, self.payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.book = response.json()['book']
        self.url = self.base + self.book['id'] + '/'
        self.shelf = self.url + 'shelf/'
        self.reading = response.json()['readings'][0]['id']

    def change(self, action, code=200, **fields):
        result = self.client.patch(self.shelf, {'action': action, **fields}, format='json')
        self.assertEqual(result.status_code, code, result.data)
        return result.json() if result.content else None

    def test_public_readers_and_private_writes(self):
        self.change('progress', reading=self.reading, page=150)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.base+'readers/').json()['count'], 1)
        library = self.client.get(self.base+'library/?owner='+str(self.a.pk)).json()
        self.assertEqual(library['results'][0]['readings'][0]['page'], 150)
        self.assertEqual(self.client.post(self.base, self.payload, format='json').status_code, 403)
        self.assertEqual(self.client.delete(self.shelf).status_code, 403)
        self.assertEqual(self.client.post(self.base+'lookup/', {}, format='json').status_code, 403)
        self.client.force_authenticate(self.b)
        self.change('finish', 404, reading=self.reading)
        self.assertEqual(self.client.delete(self.shelf).status_code, 404)
        self.client.post(self.shelf, {}, format='json')
        self.change('start')
        self.change('progress', 404, reading=self.reading, page=1)

    def test_reread_counts_readers_once_and_keeps_history(self):
        self.change('progress', 400, reading=self.reading, page=301)
        self.change('opinion', rating=5, review='Great')
        self.change('finish', reading=self.reading)
        row = self.change('start')
        self.assertEqual(row['readings'][0]['page'], 0)
        self.assertEqual(row['readings'][1]['page'], 300)
        self.assertEqual(row['rating'], 5)
        self.change('finish', 404, reading=self.reading)
        self.change('finish', reading=row['readings'][0]['id'])
        self.assertEqual(self.client.get(self.url).json()['finished'], 1)
        self.assertEqual(Shelf.objects.count(), 1)

    def test_wishlist_keeps_progress_and_only_rereading_starts_another_reading(self):
        self.change('opinion', rating=4, review='Good')
        before = self.change('progress', reading=self.reading, page=150)
        waiting = self.change('status', status='want', previous='reading', reading=self.reading)
        self.assertEqual(waiting['status'], 'want')
        self.assertEqual(self.client.get(self.url).json()['reading'], 0)
        self.change('progress', 400, page=10, reading=self.reading)
        self.change('status', 409, status='finished', previous='reading', reading=self.reading)
        self.change('status', 409, status='reading', previous='want', reading=self.reading + 1)
        self.change('status', 400, status='invalid', previous='want', reading=self.reading)
        resumed = self.change('status', status='reading', previous='want', reading=self.reading)
        self.assertEqual(resumed, before)
        self.change('status', status='want', previous='reading', reading=self.reading)
        finished = self.change('status', status='finished', previous='want', reading=self.reading)
        self.assertEqual(finished['readings'][0]['page'], 300)
        self.assertTrue(finished['readings'][0]['finished'])
        self.change('status', status='want', previous='finished', reading=self.reading)
        self.assertEqual(self.change('status', status='finished', previous='want', reading=self.reading), finished)
        again = self.change('status', status='reading', previous='finished', reading=self.reading)
        self.assertEqual(again['readings'][1:], finished['readings'])
        self.assertEqual(again['readings'][0]['page'], 0)

    def test_only_owner_changes_status_and_unstarted_wishlist_can_be_finished(self):
        self.client.force_authenticate(None)
        self.change('status', 403, status='want', previous='reading', reading=self.reading)
        self.client.force_authenticate(self.b)
        self.change('status', 404, status='want', previous='reading', reading=self.reading)
        self.client.post(self.shelf, {'status': 'want'}, format='json')
        finished = self.change('status', status='finished', previous='want', reading=None)
        self.assertEqual(finished['readings'][0]['page'], 300)
        self.assertTrue(finished['readings'][0]['finished'])
        self.client.force_authenticate(self.a)
        self.assertEqual(self.client.get(self.url).json()['mine']['status'], 'reading')

    def test_opinions_and_reuse(self):
        self.change('opinion', rating=5)
        self.client.force_authenticate(self.b)
        self.client.post(self.base, {**self.payload, 'title': 'A BOOK'}, format='json')
        self.assertEqual(Book.objects.count(), 1)
        self.change('opinion', 400, rating=6)
        self.change('opinion', rating=4)
        self.assertEqual(self.client.get(self.url).json()['average'], 4.5)
        self.change('opinion', rating=3)
        result = self.client.get(self.url).json()
        self.assertEqual((result['average'], result['ratings']), (4, 2))
        self.change('opinion', rating=None)
        self.assertEqual(self.client.get(self.url).json()['ratings'], 1)
        self.b.delete()
        self.assertEqual(Shelf.objects.count(), 1)

    def test_isbn(self):
        for isbn, code in [('abc', 400), ('0-306-40615-2', 201), ('9780306406157', 200)]:
            result = self.client.post(self.base, {**self.payload, 'isbn': isbn}, format='json')
            self.assertEqual(result.status_code, code, result.data)
        self.assertEqual(Book.objects.count(), 2)
        self.assertEqual(self.client.get(self.base+'?q=0306406152').json()['count'], 1)
        conflict = {**self.payload, 'isbn': '9780306406157', 'pages': 25}
        self.assertEqual(self.client.post(self.base, conflict, format='json').status_code, 400)

    def test_linked_note_survives_removal(self):
        result = self.client.post('/api/notes/', {'title': 'Thoughts', 'body': 'Hi',
                                  'book_id': self.book['id']}, format='json').json()
        self.assertEqual(result['book'], self.book)
        self.assertEqual(self.client.get(self.url).json()['notes'], 1)
        self.assertEqual(self.client.delete(self.shelf).status_code, 204)
        detail = '/api/notes/' + result['id'] + '/'
        self.client.patch(detail, {'title': 'Updated'}, format='json')
        notes = self.client.get('/api/notes/?book=' + self.book['id']).json()
        self.assertEqual(notes['results'][0]['title'], 'Updated')
        self.client.patch(detail, {'book_id': None}, format='json')
        self.assertEqual(self.client.get(self.url).json()['notes'], 0)

    @patch('books.lookup.fetch')
    def test_openlibrary_pages(self, fetch):
        fetch.return_value = '{"docs":[{"title":"Dune","number_of_pages_median":605},{"title":"Other","number_of_pages_median":-1}]}'
        self.assertEqual([hit['pages'] for hit in openlibrary('Dune', '')], [605, None])
        self.assertIn('number_of_pages_median', fetch.call_args.args[1]['fields'])
        fetch.return_value = '{"ISBN:9780441172719":{"title":"Dune","authors":[{"name":"Frank Herbert"}],"number_of_pages":896}}'
        self.assertEqual(openlibrary('', '9780441172719'), [
            {'title': 'Dune', 'author': 'Frank Herbert', 'isbn': '9780441172719', 'pages': 896}])
        fetch.side_effect = ['{}', '{"docs":[{"title":"Dune","number_of_pages_median":605}]}']
        self.assertIsNone(openlibrary('', '9780441172719')[0]['pages'])

    @patch('books.lookup.fetch')
    def test_lookup(self, fetch):
        fetch.return_value = '{"docs":[{"title":"Dune","author_name":["Frank Herbert"]}]}'
        self.assertEqual(openlibrary('Dune', '')[0]['author'], 'Frank Herbert')
        fetch.return_value = '''<records><record xmlns="urn:marc"><datafield tag="245">
           <subfield code="a">Test /</subfield></datafield><datafield tag="300">
           <subfield code="a">125 sider</subfield></datafield></record></records>'''
        self.assertEqual(norwegian('Test', '')[0]['pages'], 125)
        fetch.side_effect = ValueError
        self.assertEqual(self.client.post(self.base + 'lookup/', {'source': 'openlibrary',
                         'query': 'Missing'}, format='json').status_code, 400)

    @patch('books.lookup.fetch')
    def test_cover_requires_matching_catalogue_metadata_and_persists_result(self, fetch):
        self.client.force_authenticate(None)
        cache.delete('books:cover:busy')
        self.addCleanup(cache.delete, 'books:cover:busy')
        fetch.return_value = """{"docs":[
            {"title":"A book","author_name":["Someone else"],"cover_i":1},
            {"title":"A book II","author_name":["An author"],"cover_i":2},
            {"title":"A book","author_name":["An author"],"cover_i":"url"},
            {"title":"A BOOK","author_name":["An Author"],"cover_i":12}]}"""
        self.assertEqual(self.client.get(self.url + 'cover/?title=ignored').json(), {'coverId': 12})
        cache.delete(f"book-cover:{self.book['id']}")
        self.assertEqual(self.client.get(self.url).json()['cover_id'], 12)
        shelf = self.client.get(self.base + 'library/', {'owner': self.a.pk}).json()
        self.assertEqual(shelf['results'][0]['book']['cover_id'], 12)
        self.assertEqual(self.client.get(self.url + 'cover/').json(), {'coverId': 12})
        fetch.assert_called_once_with('https://openlibrary.org/search.json', {
            'title': 'A book', 'author': 'An author', 'fields': 'title,author_name,cover_i', 'limit': 8,
        })

    @patch('books.lookup.fetch')
    def test_cover_lookup_preserves_a_concurrent_selection(self, fetch):
        cache.delete('books:cover:busy')
        self.addCleanup(cache.delete, 'books:cover:busy')

        def concurrent_selection(*args):
            Book.objects.filter(pk=self.book['id']).update(cover_id=42)
            return '{"docs":[{"title":"A book","author_name":["An author"],"cover_i":12}]}'

        fetch.side_effect = concurrent_selection
        self.assertEqual(self.client.get(self.url + 'cover/').json(), {'coverId': 42})
        self.assertEqual(self.client.get(self.url).json()['cover_id'], 42)

    @patch('books.lookup.fetch')
    def test_cover_miss_and_provider_failure_are_cached(self, fetch):
        self.addCleanup(cache.delete, 'books:cover:busy')
        for i, result in enumerate(['{"docs":[]}', 'invalid']):
            book = Book.objects.create(title='Book', author='Author', identity=str(i))
            cache.delete('books:cover:busy')
            fetch.return_value = result
            for _ in range(2):
                self.assertEqual(self.client.get(f'{self.base}{book.pk}/cover/').json(), {'coverId': None})
            self.assertEqual(fetch.call_count, i + 1)

    @patch('books.lookup.fetch')
    def test_edition_selection(self, fetch):
        cache.delete('books:editions:busy')
        self.addCleanup(cache.delete, 'books:editions:busy')
        self.addCleanup(cache.delete, 'books:editions:OL123W:2')
        url = self.base + 'editions/'
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(url, {'work': 'OL123W'}, format='json').status_code, 403)
        self.client.force_authenticate(self.a)
        self.assertEqual(self.client.post(url, {'work': '../test'}, format='json').status_code, 400)
        fetch.assert_not_called()
        fetch.return_value = """{"size":22,"entries":[
          {"title":"Dune","publish_date":"April 1990","languages":[{"key":"/languages/eng"}],
           "publishers":["Ace"],"number_of_pages":896,"isbn_13":["bad"],"isbn_10":["0441172717"],"covers":[-1,1234]},
          {"title":"Dune","publish_date":"1965","isbn_13":["123"]}]}"""
        response = self.client.post(url, {'work': 'OL123W', 'page': 2}, format='json').json()
        first, second = response['results']
        self.assertFalse(response['more'])
        self.assertEqual(first['isbn'], '9780441172719')
        self.assertEqual(first['pages'], 896)
        self.assertEqual(first['languages'], ['eng'])
        self.assertEqual(first['year'], '1990')
        self.assertEqual(second['isbn'], '')
        self.assertIsNone(second['pages'])
        self.assertIsNone(second['coverToken'])
        self.assertEqual(self.client.post(url, {'work': 'OL123W', 'page': 2}, format='json').json(), response)
        fetch.assert_called_once_with('https://openlibrary.org/works/OL123W/editions.json', {'offset': 20, 'limit': 20})
        data = {'title': first['title'], 'author': 'Frank Herbert', 'isbn': first['isbn'],
                'pages': first['pages'], 'coverToken': first['coverToken']}
        self.assertEqual(self.client.post(self.base, {**data, 'coverToken': 'invalid'}, format='json').status_code, 400)
        changed = self.client.post(self.base, {**data, 'isbn': ''}, format='json').json()
        self.assertIsNone(changed['book']['cover_id'])
        saved = self.client.post(self.base, data, format='json').json()['book']
        self.assertEqual(saved['cover_id'], 1234)
        self.assertEqual(self.client.get(self.base + saved['id'] + '/').json()['cover_id'], 1234)

    def manage(self, action, fields=None, version=None):
        if version is None:
            version = self.client.get(self.url).json()['management']['version']
        return self.client.post(self.url + 'manage/', {
            'action': action, 'version': version, **({'fields': fields} if fields else {}),
        }, format='json')

    def test_only_admin_edits_shared_data(self):
        self.change('progress', reading=self.reading, page=150)
        self.change('pages', 400, pages=450)
        self.assertNotIn('management', self.client.get(self.url).json())
        for action in ('edit', 'delete', 'hide'):
            self.assertEqual(self.manage(action, version='2026-01-01T00:00:00Z').status_code, 403)
        with self.settings(OPENNOTE_ADMIN_ID=str(self.b.pk)):
            self.client.force_authenticate(self.b)
            details = self.client.get(self.url).json()['management']
            self.assertTrue(details['inUse'])
            self.assertEqual(self.manage('delete').status_code, 400)
            self.assertEqual(self.manage('edit', {**self.payload, 'pages': 100}).status_code, 400)
            self.assertEqual(self.manage('edit', {**self.payload, 'isbn': 'bad'}).status_code, 400)
            other = {**self.payload, 'title': 'Other'}
            self.client.post(self.base, other, format='json')
            self.assertEqual(self.manage('edit', other).status_code, 400)
            Shelf.objects.filter(owner=self.a).update(page_count=450)
            fields = {**self.payload, 'title': 'Corrected', 'pages': 400, 'isbn': '0-306-40615-2'}
            self.assertEqual(self.manage('edit', fields).status_code, 204)
            self.assertEqual(self.manage('hide', version=details['version']).status_code, 409)
            self.assertEqual(self.client.get(self.url).json()['isbn'], '9780306406157')
            self.client.force_authenticate(self.a)
            self.assertIsNone(self.client.get(self.url).json()['mine']['page_count'])
            self.assertEqual(self.change('finish', reading=self.reading)['readings'][0]['page'], 400)

    def test_deletion_rechecks_all_links(self):
        from notes.models import Note
        from easywork.models import BookPoint, Star, Placement
        self.client.delete(self.shelf)
        with self.settings(OPENNOTE_ADMIN_ID=str(self.a.pk)):
            details = self.client.get(self.url).json()['management']
            self.assertFalse(details['inUse'])
            note = Note.objects.create(owner=self.a, book_id=self.book['id'], title='T', body='B')
            self.assertEqual(self.manage('delete', version=details['version']).status_code, 400)
            note.delete()
            point = BookPoint.objects.create(owner=self.a, book_id=self.book['id'], x=20, y=33)
            point.placements.add(Placement.objects.create(owner=self.a, x=30, y=30,
                                 star=Star.objects.create(owner=self.a, title='T')))
            self.assertEqual(self.manage('delete').status_code, 400)
            point.placements.clear()
            self.assertEqual(self.manage('delete').status_code, 204)
            self.assertEqual(self.client.get(self.url).status_code, 404)
