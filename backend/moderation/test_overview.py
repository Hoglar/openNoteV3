from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from books.models import Book
from easywork.models import Star
from habits.models import Habit
from notes.models import Comment, Note
from todos.models import Task
from .models import Report


class OverviewTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(display_name='Admin')
        self.reader = User.objects.create_user(display_name='Reader')
        settings = self.settings(OPENNOTE_ADMIN_ID=str(self.admin.pk))
        settings.enable()
        self.addCleanup(settings.disable)
        self.client.force_authenticate(self.admin)

    def test_read_only_and_admin_only(self):
        for endpoint in ('dashboard', 'system'):
            url = f'/api/moderation/{endpoint}/'
            for user in (None, self.reader):
                self.client.force_authenticate(user)
                self.assertEqual(self.client.get(url).status_code, 403)
            self.client.force_authenticate(self.admin)
            self.assertEqual(self.client.post(url).status_code, 405)
            self.assertIn('no-store', self.client.get(url)['Cache-Control'])

    @patch('moderation.overview.now', return_value=datetime(2026, 12, 30, 12, tzinfo=timezone.utc))
    def test_existing_accounts_oslo_days_and_visible_totals(self, clock):
        User.objects.filter(pk=self.admin.pk).update(date_joined=datetime(2026, 11, 30, 22, 59, tzinfo=timezone.utc))
        User.objects.filter(pk=self.reader.pk).update(date_joined=datetime(2026, 11, 30, 23, tzinfo=timezone.utc))
        User.objects.create_user(date_joined=clock.return_value)
        for hidden in (False, True):
            note = Note.objects.create(owner=self.reader, title='Title', body='secret', view_count=17)
            Comment.objects.create(owner=self.reader, note=note, body='secret')
            if hidden:
                Report.objects.create(note=note, hidden=True, reason='spam')
        Star.objects.create(owner=self.reader, title='Example', exercises=[{}, {}])
        Star.objects.create(owner=self.reader, title='Empty')
        Book.objects.create(title='Book', author='Author', identity='book')
        Habit.objects.create(owner=self.reader, name='secret', start=clock.return_value.date(),
                             kind='check', frequency='daily')
        Task.objects.create(owner=self.reader, title='secret')
        data = self.client.get('/api/moderation/dashboard/').json()
        self.assertEqual(data.pop('traffic'), [])
        growth = data.pop('growth')
        self.assertEqual(len(growth), 30)
        self.assertEqual(growth[0], {'date': '2026-12-01', 'count': 1})
        self.assertEqual(growth[-1], {'date': '2026-12-30', 'count': 1})
        self.assertEqual(sum(row['count'] for row in growth), 2)
        data.pop('checked')
        self.assertEqual(data, dict(accounts=3, notes=1, views=17, comments=1,
                                    stars=2, exercises=2, books=1, habits=1, tasks=1))

    def test_system_with_and_without_timestamp(self):
        with TemporaryDirectory() as folder:
            marker = Path(folder) / 'last-success'
            with patch('moderation.overview.BACKUP_MARKER', marker):
                url = '/api/moderation/system/'
                self.assertIsNone(self.client.get(url).json()['backup'])
                marker.touch()
                data = self.client.get(url).json()
                self.assertTrue(data['backup'])
                self.assertGreater(data['databaseBytes'], 0)
                self.assertGreater(data['disk']['total'], 0)
                self.assertNotIn(folder, str(data))

    @patch('moderation.overview.now')
    def test_site_traffic_separate_daily_counts_with_oslo_midnight(self, clock):
        browser = APIClient(enforce_csrf_checks=True)
        url = '/api/traffic/open/'
        self.assertEqual(browser.get(url).status_code, 405)
        self.assertEqual(browser.post(url).status_code, 403)
        token = browser.get('/api/auth/session/').json()['csrfToken']
        browser.credentials(HTTP_X_CSRFTOKEN=token)
        clock.return_value = datetime(2026, 12, 28, 22, 59, tzinfo=timezone.utc)
        self.assertEqual(browser.post(url).status_code, 204)
        self.assertEqual(browser.post(url).status_code, 204)
        self.assertEqual(browser.post('/api/traffic/navigate/').status_code, 204)
        clock.return_value = datetime(2026, 12, 28, 23, tzinfo=timezone.utc)
        self.assertEqual(browser.post(url).status_code, 204)
        clock.return_value = datetime(2026, 12, 30, 12, tzinfo=timezone.utc)
        self.assertEqual(self.client.get('/api/moderation/dashboard/').json()['traffic'], [
            {'date': '2026-12-28', 'openings': 2, 'navigations': 1},
            {'date': '2026-12-29', 'openings': 1, 'navigations': 0},
            {'date': '2026-12-30', 'openings': 0, 'navigations': 0},
        ])
