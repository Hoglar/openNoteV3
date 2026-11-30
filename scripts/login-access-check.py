"""Verify login is blocked from this network, including spoofed forwarding headers."""
import argparse
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request

parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='https://localhost')
parser.add_argument('--allowed-ip', default='192.0.2.1')
args = parser.parse_args()
url = urllib.parse.urlsplit(args.base_url)
assert url.scheme == 'https' and not url.username and not url.query and not url.fragment
# Only the isolated localhost workflow uses an untrusted test certificate.
context = ssl._create_unverified_context() if url.hostname == 'localhost' else ssl.create_default_context()


def status(path, headers=None):
    request = urllib.request.Request(args.base_url.rstrip('/') + path, headers=headers or {})
    try:
        with urllib.request.urlopen(request, context=context, timeout=15) as response:
            return response.status
    except urllib.error.HTTPError as error:
        return error.code


for attempt in range(10):
    try:
        if status('/api/health/') == 200:
            break
    except OSError:
        pass
    time.sleep(0.5)
else:
    raise SystemExit('HTTPS/proxy/database not ready.')

for path in ('/accounts', '/accounts/google/login/callback/', '/_allauth',
             '/_allauth/browser/v1/auth/provider/redirect'):
    for headers in ({}, {'X-Forwarded-For': args.allowed_ip, 'X-Real-IP': args.allowed_ip,
                        'Forwarded': 'for=' + args.allowed_ip}):
        assert status(path, headers) == 403, path
for path in ('/', '/api/health/', '/api/auth/session/'):
    assert status(path) == 200, path
print('Login blocked outside allowed network, spoofed headers rejected, public reads available.')
