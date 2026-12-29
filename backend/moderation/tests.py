from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from notes.models import Comment, Note
from .models import Report


class ModerationTests(TestCase):
    def setUp(self):
        self.owner, self.reader, self.admin = [
            User.objects.create_user(display_name=name) for name in ('Writer', 'Admin', 'Moderator')]
        self.settings_override = self.settings(OPENNOTE_ADMIN_ID=str(self.admin.pk))
        self.settings_override.enable()
        self.addCleanup(self.settings_override.disable)
        self.client = APIClient()
        self.note = Note.objects.create(title='Title', body='Text', owner=self.owner)
        self.comment = Comment.objects.create(owner=self.owner, note=self.note, body='Comment')
        self.detail = f'/api/notes/{self.note.pk}/'
        self.comments = self.detail + 'comments/'
        self.queue = '/api/moderation/queue/'
        self.mine = '/api/moderation/mine/'

    def report(self, item):
        return self.client.post('/api/moderation/reports/', {
            'target': item.pk, 'kind': item._meta.model_name, 'reason': 'spam',
        }, format='json')

    def decide(self, row, action):
        return self.client.post(self.queue + str(row['id']) + '/', {
            'action': action, 'version': row['version'],
        }, format='json')

    def test_access_and_dismissal(self):
        self.assertEqual(self.report(self.note).status_code, 403)
        self.assertEqual(self.client.get(self.queue).status_code, 403)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.report(self.note).status_code, 403)
        self.client.force_authenticate(self.reader)
        for _ in range(2):
            self.assertEqual(self.report(self.note).status_code, 204)
        self.assertEqual(Report.objects.count(), 1)
        self.assertEqual(self.client.get(self.queue).status_code, 403)
        self.assertEqual(self.client.get(self.mine).data['count'], 0)
        self.client.force_authenticate(self.admin)
        row = self.client.get(self.queue).data['results'][0]
        self.assertNotIn('reporter', row)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.decide(row, 'hide').status_code, 403)
        self.note.body = 'Changed'
        self.note.save()
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.decide(row, 'hide').status_code, 409)
        row = self.client.get(self.queue).data['results'][0]
        self.assertTrue(row['edited'])
        self.assertEqual(self.decide(row, 'dismiss').status_code, 204)
        self.assertFalse(Report.objects.exists())
        self.assertEqual(self.client.get(self.detail).status_code, 200)

    def hide(self, item):
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.report(item).status_code, 204)
        self.client.force_authenticate(self.admin)
        row = self.client.get(self.queue).data['results'][0]
        self.assertEqual(self.decide(row, 'hide').status_code, 204)
        self.client.force_authenticate(None)
        return row

    def test_hidden_visibility_and_restoration(self):
        comment = self.hide(self.comment)
        self.assertEqual(self.client.get(self.comments).data['count'], 0)
        self.assertEqual(self.client.get(self.comments + str(self.comment.id) + '/').status_code, 404)
        note = self.hide(self.note)
        self.reader.delete()
        self.assertEqual(self.client.get('/api/notes/', {'owner': self.owner.pk}).data['count'], 0)
        self.assertEqual(self.client.get(self.detail).status_code, 404)
        self.assertEqual(self.client.post(self.detail + 'views/').status_code, 404)
        self.assertEqual(self.client.get(self.comments).status_code, 404)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get(self.queue + '?status=hidden').data['count'], 2)
        self.assertEqual(self.decide(note, 'restore').status_code, 204)
        self.assertEqual(self.client.get(self.comments).data['count'], 0)
        self.assertEqual(self.decide(comment, 'restore').status_code, 204)
        self.assertEqual(self.client.get(self.comments).data['count'], 1)

    def test_hidden_deletion_and_limit(self):
        row = self.hide(self.note)
        url = self.mine + str(row['id']) + '/'
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.get(self.mine).data['count'], 1)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(Report.objects.exists())
        self.client.force_authenticate(self.reader)
        for i in range(11):
            note = Note.objects.create(owner=self.owner, title=str(i), body='Text')
            self.assertEqual(self.report(note).status_code, 204 if i < 10 else 429)
        self.reader.delete()
        self.assertFalse(Report.objects.exists())

    def test_role_and_csrf(self):
        client = APIClient(enforce_csrf_checks=True)
        client.force_login(self.admin)
        self.assertTrue(client.get('/api/auth/session/').json()['user']['isModerator'])
        self.assertEqual(client.post(self.queue + '1/').status_code, 403)
        with self.settings(OPENNOTE_ADMIN_ID=''):
            self.assertEqual(client.get(self.queue).status_code, 403)

    def test_book_counts_and_duplicate_reports(self):
        from books.models import Book
        book = Book.objects.create(title='Title', author='Writer', identity='example')
        self.note.book = book
        self.note.save()
        url = f'/api/books/{book.pk}/'
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.report(self.note).status_code, 204)
        self.assertEqual(self.client.get(url).json()['notes'], 1)
        self.hide(self.note)
        self.assertEqual(self.client.get(url).json()['notes'], 0)
        self.assertEqual(Report.objects.count(), 1)
        self.assertIsNone(Report.objects.get().reporter)
        self.assertEqual(self.client.get('/api/notes/', {'book': book.pk}).data['count'], 0)

    def test_book_reports_hide_and_restore_links_without_losing_data(self):
        self.client.force_authenticate(self.owner)
        data = {'title': 'Algebra', 'author': 'Ada', 'pages': 120}
        book = self.client.post('/api/books/', data, format='json').json()['book']
        pk = book['id']
        url = f'/api/books/{pk}/'
        self.note.book_id = pk
        self.note.save()
        star = self.client.post('/api/stars/', {'title': 'Math'}, format='json').json()['id']
        link = f'/api/map/{star}/books/{pk}/'
        self.assertEqual(self.client.post(link).status_code, 200)
        report = {'kind': 'book', 'target': pk, 'reason': 'pages'}
        for _ in range(2):
            self.assertEqual(self.client.post('/api/moderation/reports/', report, format='json').status_code, 204)
        self.assertEqual(Report.objects.count(), 1)
        self.client.force_authenticate(self.admin)
        row = self.client.get(self.queue).json()['results'][0]
        self.assertEqual(row['bookId'], pk)
        self.assertEqual(row['reason'], 'pages')
        self.assertEqual(self.decide(row, 'hide').status_code, 204)
        hidden = self.client.get(self.queue + '?status=hidden').json()['results'][0]
        self.assertEqual(self.client.delete(self.mine + str(hidden['id']) + '/').status_code, 404)
        self.client.force_authenticate(self.owner)
        for path in (url, url + 'cover/', url + 'community/', f'/api/map/books/{pk}/'):
            self.assertEqual(self.client.get(path).status_code, 404)
        for path in ('/api/books/', '/api/books/readers/', f'/api/books/library/?owner={self.owner.pk}',
                     f'/api/notes/?book={pk}'):
            self.assertEqual(self.client.get(path).json()['count'], 0)
        self.assertEqual(self.client.get('/api/map/').json()['books'], [])
        self.assertEqual(self.client.post(link).status_code, 404)
        self.assertEqual(self.client.post('/api/books/', data, format='json').status_code, 400)
        self.assertEqual(self.client.post(url + 'shelf/').status_code, 404)
        self.assertIsNone(self.client.get(self.detail).json()['book'])
        self.assertEqual(self.client.patch(self.detail, {'book_id': pk}, format='json').status_code, 400)
        self.client.patch(self.detail, {'book_id': None, 'title': 'Changed'}, format='json')
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.decide(hidden, 'restore').status_code, 204)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.get(self.detail).json()['book']['id'], pk)
        self.assertEqual(self.client.get('/api/map/').json()['books'][0]['id'], pk)
        self.assertEqual(self.client.get(url).json()['mine']['status'], 'reading')

    def test_admin_hides_in_use_book_without_a_prior_report(self):
        self.client.force_authenticate(self.owner)
        entry = self.client.post('/api/books/', {'title': 'B', 'author': 'A'}, format='json').json()
        url = f"/api/books/{entry['book']['id']}/"
        self.client.force_authenticate(self.admin)
        version = self.client.get(url).json()['management']['version']
        change = {'action': 'hide', 'version': version}
        self.assertEqual(self.client.post(url + 'manage/', change, format='json').status_code, 204)
        profile = self.client.get(f'/api/profiles/{self.owner.pk}/').json()
        self.assertEqual(profile['counts']['books'], 0)
        self.assertEqual(profile['reading'], [])
        self.assertFalse(any(item['kind'] == 'book' for item in profile['activity']))
        hidden = self.client.get(self.queue + '?status=hidden').json()['results'][0]
        self.assertEqual(hidden['reason'], 'admin')
        self.assertEqual(self.decide(hidden, 'restore').status_code, 204)
        self.assertEqual(self.client.get(url).status_code, 200)
