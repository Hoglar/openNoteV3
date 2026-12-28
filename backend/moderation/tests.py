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
