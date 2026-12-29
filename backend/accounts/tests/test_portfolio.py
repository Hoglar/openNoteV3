from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from books.models import Book, Shelf
from easywork.models import BookPoint, Placement, Star
from moderation.models import Report
from notes.models import Note


class PortfolioTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(display_name='Ada')
        self.other = User.objects.create_user(display_name='Linus')
        self.url = f'/api/profiles/{self.user.pk}/'

    def test_bio_belongs_to_current_account(self):
        path = '/api/auth/bio/'
        self.assertEqual(self.client.patch(path, {'bio': 'text'}).status_code, 403)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(path, {'bio': 'a' * 281}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(path, {'bio': ' Hello '}, format='json').status_code, 200)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.patch(path, {'bio': '', 'id': self.user.pk}, format='json').status_code, 400)
        self.assertEqual(self.client.get(self.url).json()['bio'], 'Hello')
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(path, {'bio': ''}, format='json').status_code, 200)
        self.assertEqual(self.client.get(self.url).json()['bio'], '')

    def test_public_only_and_featured(self):
        Note.objects.create(title='Pinned', body='one', owner=self.user, pinned=True)
        Note.objects.create(title='Recent', body='two', owner=self.user)
        hidden = Note.objects.create(title='Removed', body='three', owner=self.user, pinned=True)
        Report.objects.create(note=hidden, hidden=True, reason='spam')
        star = Star.objects.create(title='Borrowed', owner=self.other)
        Placement.objects.create(owner=self.user, star=star, x=40, y=60)
        book = Book.objects.create(title='Dune', author='Frank Herbert', identity='dune')
        Shelf.objects.create(owner=self.user, book=book, status='reading')
        data = self.client.get(self.url).json()
        self.assertEqual(data['counts'], {'notes': 2, 'stars': 1, 'books': 1})
        self.assertEqual([n['title'] for n in data['notes']], ['Pinned'])
        self.assertEqual(data['reading'][0]['title'], 'Dune')
        self.assertEqual(data['stars'][0]['title'], 'Borrowed')
        self.assertEqual([e['title'] for e in data['activity']], ['Dune', 'Recent', 'Pinned'])
        self.assertNotIn('Removed', str(data))
        self.assertEqual(set(data), {'notes', 'counts', 'reading', 'bio', 'activity', 'stars', 'edges'})
        self.user.delete()
        self.assertEqual(self.client.get(self.url).status_code, 404)

    def test_combined_profile_counts_before_preview_limits(self):
        Note.objects.bulk_create([Note(owner=self.user, title=str(i), body='Text') for i in range(7)])
        stars = Star.objects.bulk_create([Star(owner=self.user, title=str(i)) for i in range(43)])
        Placement.objects.bulk_create([Placement(owner=self.user, star=s, x=25, y=50) for s in stars])
        with self.assertNumQueries(10):
            data = self.client.get('/api/profiles/', {'name': 'ada', 'overview': '1'}).json()
        self.assertEqual(data['displayName'], 'Ada')
        preview = data['overview']
        self.assertEqual(preview['counts'], {'notes': 7, 'stars': 43, 'books': 0})
        self.assertEqual(len(preview['notes']), 3)
        self.assertEqual(len(preview['stars']), 40)
        self.assertEqual(preview, self.client.get(self.url).json())

    def test_preview_shows_each_linked_book_once_without_requiring_a_shelf(self):
        book = Book.objects.create(title='Dune', author='Frank Herbert', identity='dune')
        point = BookPoint.objects.create(book=book, owner=self.user, x=31, y=50)
        for title in ('A', 'B'):
            star = Star.objects.create(owner=self.user, title=title)
            point.placements.add(Placement.objects.create(owner=self.user, star=star, x=20, y=50))
        data = self.client.get(self.url).json()
        self.assertEqual(data['counts'], {'notes': 0, 'stars': 2, 'books': 0})
        self.assertEqual(data['reading'], [])
        key = 'book-' + str(book.pk)
        self.assertEqual(data['stars'][2:], [{'id': key, 'bookId': str(book.pk), 'title': 'Dune', 'x': 31, 'y': 50}])
        self.assertCountEqual(data['edges'], [[p['id'], key] for p in data['stars'][:2]])
        Report.objects.create(book=book, hidden=True, reason='admin')
        hidden = self.client.get(self.url).json()
        self.assertEqual(hidden['edges'], [])
        self.assertEqual(len(hidden['stars']), 2)
