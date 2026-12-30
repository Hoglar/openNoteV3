from unittest.mock import MagicMock, patch
from urllib.parse import parse_qs, urlparse

from allauth.socialaccount.models import SocialAccount
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from accounts.models import User
from accounts.tests.test_auth import PROVIDERS
from easywork.models import Placement, Practice, Star
from notes.models import Comment, Note


@override_settings(SOCIALACCOUNT_PROVIDERS=PROVIDERS)
class DeleteAccountTests(TestCase):
    url = '/api/auth/delete/'

    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.owner = User.objects.create_user()
        self.other = User.objects.create_user(display_name='Annen')
        self.client.force_login(self.owner)
        self.csrf = self.client.get('/api/auth/session/').json()['csrfToken']
        self.confirm = {'confirmAccountId': str(self.owner.pk)}

    def start(self):
        response = self.client.post('/accounts/delete/verify/', self.confirm, HTTP_X_CSRFTOKEN=self.csrf)
        query = parse_qs(urlparse(response.url).query)
        self.assertEqual(query['prompt'], ['select_account'])
        self.assertEqual(query['code_challenge_method'], ['S256'])
        return query['state'][0]

    def callback(self, state, uid='test-only'):
        with patch('allauth.socialaccount.providers.oauth2.client.OAuth2Client.get_access_token',
                   return_value={'access_token': 'synthetic'}), patch(
                'allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._fetch_user_info',
                return_value={'sub': uid}):
            return self.client.get('/accounts/google/login/callback/', {'code': 'test', 'state': state}).url

    def assert_denied(self):
        self.assertEqual(self.client.post(self.url, self.confirm, content_type='application/json',
                                          HTTP_X_CSRFTOKEN=self.csrf).status_code, 409)
        self.assertEqual(User.objects.count(), 2)
        self.assertEqual(self.client.get('/api/auth/session/').json()['user']['id'], str(self.owner.pk))

    def test_requires_fresh_same_identity_and_allows_cancellation(self):
        SocialAccount.objects.create(user=self.owner, provider='google', uid='test-only')
        SocialAccount.objects.create(user=self.other, provider='google', uid='other')
        self.assertEqual(self.client.post('/accounts/delete/verify/', self.confirm).status_code, 403)
        self.assert_denied()
        for uid in ['other', 'unknown']:
            self.assertEqual(self.callback(self.start(), uid), '/account?delete=failed')
            self.assert_denied()
        self.client.get('/accounts/google/login/callback/', {'state': self.start(), 'error': 'access_denied'})
        self.assert_denied()
        with patch('accounts.deletion.time', return_value=1):
            stale = self.start()
        self.assertEqual(self.callback(stale), '/account?delete=failed')
        self.assert_denied()
        self.assertEqual(self.callback(self.start()), '/account?delete=confirm')
        self.client.post('/accounts/delete/verify/', {**self.confirm, 'cancel': '1'}, HTTP_X_CSRFTOKEN=self.csrf)
        self.assert_denied()
        with patch('accounts.deletion.time', return_value=1):
            self.assertEqual(self.callback(self.start()), '/account?delete=confirm')
        self.assert_denied()

    def test_github_verification_is_bound_to_this_session(self):
        SocialAccount.objects.create(user=self.owner, provider='github', uid='123')
        other_browser = Client()
        other_browser.force_login(self.owner)
        state = self.start()
        http = MagicMock()
        http.__enter__.return_value.get.return_value.json.return_value = {'id': 123, 'login': 'synthetic'}
        with patch('allauth.socialaccount.providers.oauth2.client.OAuth2Client.get_access_token',
                   return_value={'access_token': 'synthetic'}), patch(
                'allauth.socialaccount.adapter.DefaultSocialAccountAdapter.get_requests_session', return_value=http):
            response = self.client.get('/accounts/github/login/callback/', {'code': 'test', 'state': state})
        self.assertEqual(response.url, '/account?delete=confirm')
        self.assertTrue(self.client.get('/api/auth/session/').json()['deletionVerified'])
        self.assertFalse(other_browser.get('/api/auth/session/').json()['deletionVerified'])

    def test_only_confirmed_authenticated_post_for_current_account(self):
        self.assertEqual(self.client.get(self.url).status_code, 405)
        self.assertEqual(self.client.post(self.url, self.confirm, content_type='application/json').status_code, 403)
        self.assertEqual(Client().post(self.url, self.confirm, content_type='application/json').status_code, 403)
        for data in [{}, {'confirmAccountId': str(self.other.pk)}]:
            self.assertEqual(self.client.post(self.url, data, content_type='application/json',
                                              HTTP_X_CSRFTOKEN=self.csrf).status_code, 400)
        self.assertEqual(User.objects.count(), 2)

    def test_delete_own_content_and_dependents_and_end_session_access(self):
        second_browser = Client()
        second_browser.force_login(self.owner)
        SocialAccount.objects.create(user=self.owner, provider='google', uid='test-only')
        own_star = Star.objects.create(owner=self.owner, title='Slettes')
        kept_star = Star.objects.create(owner=self.other, title='Beholdes')
        Placement.objects.create(owner=self.other, star=own_star, x=2, y=1)
        Placement.objects.create(owner=self.owner, star=kept_star, x=1, y=2)
        for user, star in [(self.other, own_star), (self.owner, kept_star), (self.other, kept_star)]:
            Practice.objects.create(owner=user, star=star, exercise_id='1', completed_at=timezone.now())
        own_note = Note.objects.create(owner=self.owner, title='Slettes')
        kept_note = Note.objects.create(owner=self.other, title='Beholdes')
        kept_note.stars.add(own_star)
        Comment.objects.create(owner=self.other, note=own_note, body='Svar')
        Comment.objects.create(owner=self.owner, note=kept_note, body='Svar')
        kept_comment = Comment.objects.create(owner=self.other, note=kept_note, body='Beholdes')

        self.assertEqual(self.callback(self.start()), '/account?delete=confirm')
        self.assertTrue(self.client.get('/api/auth/session/').json()['deletionVerified'])
        self.assertEqual(self.client.post(self.url, self.confirm, content_type='application/json').status_code, 403)
        result = self.client.post(self.url, self.confirm, content_type='application/json', HTTP_X_CSRFTOKEN=self.csrf)
        self.assertEqual(result.status_code, 200)
        self.assertIsNone(result.json()['user'])
        self.assertEqual(list(User.objects.all()), [self.other])
        self.assertEqual(list(Note.objects.all()), [kept_note])
        self.assertEqual(list(Star.objects.all()), [kept_star])
        self.assertFalse(kept_note.stars.exists())
        self.assertEqual(list(Comment.objects.all()), [kept_comment])
        self.assertFalse(Placement.objects.exists())
        self.assertEqual(list(Practice.objects.values_list('owner_id', 'star_id')), [(self.other.pk, kept_star.pk)])
        self.assertFalse(SocialAccount.objects.exists())
        for browser in (self.client, second_browser):
            self.assertIsNone(browser.get('/api/auth/session/').json()['user'])
