from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.db import close_old_connections, connections
from django.test import Client, TransactionTestCase

from accounts.models import User


class UsernameConcurrencyTests(TransactionTestCase):
    def choose_together(self, choices):
        clients = []
        for user, name in choices:
            client = Client()
            client.force_login(user)
            clients.append((client, name))
        barrier = Barrier(2)

        def choose(pair):
            client, name = pair
            close_old_connections()
            try:
                barrier.wait(timeout=10)
                response = client.post('/api/auth/profile/', {'displayName': name}, content_type='application/json')
                return response.status_code, response.json()
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as workers:
            return list(workers.map(choose, clients))

    def test_two_accounts_cannot_claim_same_name(self):
        first, second = User.objects.create_user(), User.objects.create_user()
        results = self.choose_together([(first, 'Stjerne'), (second, 'stjerne')])
        self.assertEqual(sorted(status for status, _ in results), [200, 409])
        self.assertEqual(User.objects.filter(display_name__iexact='stjerne').count(), 1)

    def test_simultaneous_choices_cannot_rename_one_account(self):
        user = User.objects.create_user()
        results = self.choose_together([(user, 'Måne'), (user, 'Sol')])
        self.assertEqual(sorted(status for status, _ in results), [200, 409])
        saved = next(body['user']['displayName'] for status, body in results if status == 200)
        user.refresh_from_db()
        self.assertEqual(user.display_name, saved)
