from unittest.mock import patch

from django.core.cache import caches
from django.test import RequestFactory, SimpleTestCase, override_settings

from accounts.middleware import RateLimitMiddleware


@override_settings(RATE_LIMIT_ENABLED=True, SECURE_PROXY_SSL_HEADER=('HTTP_X_FORWARDED_PROTO', 'https'))
class RateLimitTests(SimpleTestCase):
    def test_login_and_writes_have_separate_budgets_and_reading_stays_available(self):
        cache = caches['rate_limit']
        cache.clear()
        self.addCleanup(cache.clear)
        middleware = RateLimitMiddleware(lambda request: 200)
        client = RequestFactory(HTTP_X_OPENNOTE_CLIENT_IP='192.0.2.1')
        with patch('accounts.middleware.time', return_value=1234):
            for _ in range(20):
                self.assertEqual(middleware(client.post('/_allauth/browser/v1/auth/provider/redirect')), 200)
            blocked = middleware(client.get('/accounts/google/login/callback/', HTTP_X_FORWARDED_FOR='192.0.2.2'))
            self.assertEqual(blocked.status_code, 429)
            self.assertEqual(blocked['Retry-After'], '26')
            self.assertEqual(middleware(client.get('/accounts/google/login/callback/', HTTP_X_OPENNOTE_CLIENT_IP='192.0.2.2')), 200)
            for _ in range(120):
                self.assertEqual(middleware(client.post('/api/traffic/open/')), 200)
            self.assertEqual(middleware(client.post('/api/traffic/navigate/')).status_code, 429)
            for _ in range(60):
                self.assertEqual(middleware(client.post('/api/notes/')), 200)
            self.assertEqual(middleware(client.delete('/api/notes/123/')).status_code, 429)
            self.assertEqual(middleware(client.get('/api/notes/')), 200)
        with patch('accounts.middleware.time', return_value=1260):
            self.assertEqual(middleware(client.post('/api/notes/')), 200)
