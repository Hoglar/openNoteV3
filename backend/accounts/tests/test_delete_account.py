from allauth.socialaccount.models import SocialAccount
from django.test import Client, TestCase
from django.utils import timezone

from accounts.models import User
from easywork.models import Placement, Practice, Star
from notes.models import Comment, Note


class DeleteAccountTests(TestCase):
    url = '/api/auth/delete/'

    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.owner = User.objects.create_user()
        self.other = User.objects.create_user(display_name='Annen')
        self.client.force_login(self.owner)
        self.csrf = self.client.get('/api/auth/session/').json()['csrfToken']
        self.confirm = {'confirmAccountId': str(self.owner.pk)}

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
