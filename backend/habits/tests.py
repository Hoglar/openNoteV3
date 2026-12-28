from datetime import date
from unittest.mock import patch

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from .models import Habit, Entry


class HabitTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(display_name='Ada')
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        clock = patch('habits.views.today', return_value=date(2026, 3, 18))
        self.clock = clock.start()
        self.addCleanup(clock.stop)
        self.list_url = '/api/habits/'

    def create(self, **values):
        payload = {'name': 'Read', 'kind': 'check', 'frequency': 'daily', 'start': '2026-03-02', **values}
        result = self.client.post(self.list_url, payload, format='json')
        self.assertEqual(result.status_code, 201, result.data)
        self.url = self.list_url + str(result.data['id']) + '/'

    def record(self, day, operation='mark', code=204, **kwargs):
        result = self.client.post(self.url + 'record/', {'date': f'2026-03-{day:02}', 'operation': operation,
                                                        **kwargs}, format='json')
        self.assertEqual(result.status_code, code, result.data)

    def stats(self):
        return self.client.get(self.url).json()['habit']['stats']

    def test_private_and_delete(self):
        self.create()
        self.record(2)
        for user in [None, User.objects.create_user()]:
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get(self.list_url).status_code, 403)
            self.assertEqual(self.client.get(self.url).status_code, 403)
            self.record(3, code=403)
        self.client.force_authenticate(User.objects.create_user(display_name='Bob'))
        self.assertEqual(self.client.get(self.list_url).json()['habits'], [])
        self.assertEqual(self.client.get(self.url).status_code, 404)
        self.record(3, code=404)
        self.assertEqual(self.client.delete(self.url).status_code, 404)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.delete(self.url).status_code, 204)
        self.assertFalse(Entry.objects.exists())
        self.create()
        self.record(3)
        self.user.delete()
        self.assertFalse(Habit.objects.exists())
        self.assertFalse(Entry.objects.exists())

    def test_sum_goal_and_corrections(self):
        self.create(kind='measure', unit='min', goal=30, strict=True)
        self.record(17, 'mark', 400)
        self.record(17, 'add', amount=15)
        self.assertEqual(self.stats()['completed'], 0)
        self.record(17, 'add', amount=20)
        self.assertEqual(self.stats()['completed'], 1)
        overview = self.client.get(self.list_url).json()['habits'][0]['days']
        self.assertEqual(len(overview), 30)
        self.assertEqual(overview[-2]['amount'], 35)
        self.record(17, 'set', amount=0)
        self.assertEqual(self.stats()['completed'], 0)
        self.assertEqual(Entry.objects.get().amount, 0)
        self.record(17, 'clear')
        self.assertFalse(Entry.objects.exists())

    def test_flexible_goal_completes_from_total_or_manual_mark(self):
        self.create(kind='measure', unit='pushups', goal=20)
        self.record(18, 'add', amount=10)
        self.assertEqual(self.stats()['completed'], 0)
        self.record(18, 'add', amount=10)
        self.assertEqual(self.stats()['current'], 1)
        self.record(18, 'add', amount=60)
        self.record(18, 'unmark', code=400)
        day = self.client.get(self.list_url).json()['habits'][0]['days'][-1]
        self.assertEqual((day['status'], day['amount']), ('done', 80))
        self.record(18, 'set', amount=5)
        self.assertEqual(self.stats()['completed'], 0)
        self.record(18)
        self.assertEqual(self.stats()['completed'], 1)
        self.record(18, 'unmark')
        self.assertEqual(self.stats()['completed'], 0)

    def test_measurement_without_goal_is_manual(self):
        self.create(kind='measure', unit='steps')
        self.record(17, 'add', amount=5000)
        self.assertEqual(self.stats()['completed'], 0)
        self.record(17)
        self.assertEqual(self.stats()['completed'], 1)

    def test_weekly(self):
        self.create(frequency='weekly', target=3)
        for d in [2, 3, 4, 5, 9, 10, 11, 16, 17]:
            self.record(d)
        self.assertEqual(self.stats(), dict(current=2, best=2, completed=9, rate=100))
        self.clock.return_value = date(2026, 3, 23)
        self.assertEqual(self.stats(), dict(current=0, best=2, completed=9, rate=66.7))
        self.record(18)
        self.assertEqual(self.stats()['current'], 3)

    def test_weekdays_and_flexible(self):
        self.create(frequency='weekdays', weekdays=[0], kind='measure', goal=30, unit='min')
        self.record(1, code=400)
        self.record(3, code=400)
        self.record(23, code=400)
        self.record(9, 'add', amount=15)
        self.record(9)
        self.record(16)
        self.assertEqual(self.stats()['current'], 2)
        self.record(16, 'unmark')
        self.assertEqual(self.stats()['current'], 0)

    def test_avoid(self):
        self.create(kind='avoid', start='2026-03-11')
        self.record(13)
        self.assertEqual(self.stats(), dict(current=4, best=4, completed=6, rate=85.7))
        self.record(13, 'unmark')
        self.assertEqual(self.stats()['current'], 7)
        self.assertEqual(self.client.get(self.url).json()['habit']['days'][76]['status'], 'pending')

    def test_monthly_and_leap_year(self):
        self.create(kind='avoid', start='2024-02-01', frequency='monthly', target=31)
        self.assertEqual(len(self.client.get(self.url + '?year=2024').json()['habit']['days']), 366)
        self.assertEqual(self.stats()['current'], 25)
        self.assertEqual(self.client.get(self.url + '?year=2023').status_code, 400)

    def test_invalid_config(self):
        for invalid in [dict(owner=str(self.user.id)), dict(strict=True), dict(frequency='weekdays'),
                        dict(frequency='weekly', target=8), dict(kind='measure', unit='min', strict=True),
                        dict(color='bad'), dict(start='2026-03-19')]:
            result = self.client.post(self.list_url, {'name': 'Read', 'kind': 'check', 'frequency': 'daily',
                                                     'start': '2026-03-02', **invalid}, format='json')
            self.assertEqual(result.status_code, 400, invalid)
