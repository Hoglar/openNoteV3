from unittest.mock import patch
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
        return result.json()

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
