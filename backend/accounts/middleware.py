from time import time

from django.conf import settings
from django.core.cache import caches
from django.http import JsonResponse
from django.utils.cache import patch_cache_control
from django.utils.crypto import salted_hmac


class PrivateAuthResponsesMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith(('/api/', '/accounts/', '/_allauth/')):
            patch_cache_control(response, private=True, no_store=True)
            response['Referrer-Policy'] = 'no-referrer'
        return response


class RateLimitMiddleware:
    """Fixed minute windows per connection address and Gunicorn process."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not settings.RATE_LIMIT_ENABLED:
            return self.get_response(request)
        if request.path == '/_allauth/browser/v1/auth/provider/redirect' or request.path in (
            '/accounts/delete/verify/', '/accounts/google/login/callback/', '/accounts/github/login/callback/',
        ):
            group, limit = 'login', 20
        elif request.path.startswith('/api/traffic/') and request.method == 'POST':
            group, limit = 'traffic', 120
        elif request.path.startswith('/api/') and request.method not in ('GET', 'HEAD', 'OPTIONS'):
            group, limit = 'write', 60
        else:
            return self.get_response(request)

        address = request.META.get('REMOTE_ADDR', '')
        if settings.SECURE_PROXY_SSL_HEADER:
            address = request.META.get('HTTP_X_OPENNOTE_CLIENT_IP') or address
        now = int(time())
        wait = 60 - now % 60
        digest = salted_hmac('opennote.rate', address).hexdigest()
        key = f'{group}:{now // 60}:{digest}'
        cache = caches['rate_limit']
        cache.add(key, 0, timeout=wait + 1)
        try:
            count = cache.incr(key)
        except ValueError:
            # Expired or evicted between add and incr.
            cache.add(key, 1, timeout=wait + 1)
            count = 1
        if count > limit:
            return JsonResponse({'error': 'For mange forespørsler. Prøv igjen om et minutt.'},
                                status=429, headers={'Retry-After': str(wait)})
        return self.get_response(request)
