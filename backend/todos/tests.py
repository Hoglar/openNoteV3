from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from .models import Task


class TodoTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(display_name='Ada')
        self.other = User.objects.create_user(display_name='Grace')
        self.client = APIClient()
        self.client.force_authenticate(self.owner)
        self.url = '/api/todos/'
        response = self.client.post(self.url, {'title': '  Fourier  '}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['title'], 'Fourier')
        self.detail = self.url + str(response.data['id']) + '/'

    def test_private_list_and_detail(self):
        for user in [None, User.objects.create_user()]:
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get(self.url).status_code, 403)
            self.assertEqual(self.client.get(self.detail).status_code, 403)
            self.assertEqual(self.client.post(self.url, {'title': 'x'}, format='json').status_code, 403)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(self.url + '?owner=' + str(self.owner.pk)).data['count'], 0)
        self.assertEqual(self.client.get(self.detail).status_code, 404)
        self.assertEqual(self.client.patch(self.detail, {'completed': True}, format='json').status_code, 404)
        self.assertEqual(self.client.delete(self.detail).status_code, 404)
        self.assertFalse(Task.objects.get().completed)

    def test_update_filter_reopen_and_delete(self):
        response = self.client.patch(self.detail, {'title': 'Series', 'checked': True}, format='json')
        self.assertEqual(response.status_code, 200)
        task = self.client.get(self.url).data['results'][0]
        self.assertTrue(task['checked'])
        self.assertFalse(task['completed'])
        self.assertEqual(self.client.post(self.url + 'complete/', {'ids': [task['id']]}, format='json').status_code, 204)
        self.assertEqual(self.client.get(self.url).data['count'], 0)
        done = self.client.get(self.url + '?status=completed')
        self.assertEqual(done.data['results'][0]['title'], 'Series')
        self.assertIn('no-store', done['Cache-Control'])
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(self.url + '?status=completed').data['count'], 0)
        self.client.force_authenticate(self.owner)
        self.client.patch(self.detail, {'checked': False}, format='json')
        self.assertEqual(self.client.get(self.url).data['count'], 1)
        self.assertEqual(self.client.delete(self.detail).status_code, 204)
        self.assertFalse(Task.objects.exists())

    def test_move_only_selected_checked_tasks_i_own(self):
        other = Task.objects.create(owner=self.other, title='Other', checked=True)
        hidden = Task.objects.create(owner=self.owner, title='Page two', checked=True)
        selected = Task.objects.create(owner=self.owner, title='Selected', checked=True)
        ids = [str(obj.pk) for obj in (other, selected, Task.objects.get(title='Fourier'))]
        response = self.client.post(self.url + 'complete/', {'ids': ids}, format='json')
        self.assertEqual(response.status_code, 204)
        self.assertEqual(Task.objects.get(completed=True), selected)
        self.assertTrue(Task.objects.get(pk=hidden.pk).checked)

    def test_validation_and_csrf(self):
        for title in [' ', 'x' * 241, 'one\ntwo']:
            self.assertEqual(self.client.post(self.url, {'title': title}, format='json').status_code, 400)
        spoof = {'title': 'x', 'owner': str(self.other.pk)}
        self.assertEqual(self.client.post(self.url, spoof, format='json').status_code, 400)
        self.assertEqual(self.client.patch(self.detail, spoof, format='json').status_code, 400)
        client = APIClient(enforce_csrf_checks=True)
        client.force_login(self.owner)
        self.assertEqual(client.delete(self.detail).status_code, 403)
        token = client.get('/api/auth/session/').json()['csrfToken']
        self.assertEqual(client.delete(self.detail, HTTP_X_CSRFTOKEN=token).status_code, 204)

    def test_pagination_and_account_deletion(self):
        Task.objects.bulk_create([Task(owner=self.owner, title=str(n)) for n in range(20)])
        Task.objects.create(owner=self.other, title='Keep')
        self.assertEqual(len(self.client.get(self.url).data['results']), 20)
        self.assertEqual(self.client.get(self.url + '?page=2').data['results'][0]['title'], 'Fourier')
        self.owner.delete()
        self.assertEqual(Task.objects.get().owner, self.other)

    def test_priority_is_private_and_survives_checking_gaps_and_reopening(self):
        def create(title):
            return self.client.post(self.url, {'title': title}, format='json').data['id']

        def titles():
            return [task['title'] for task in self.client.get(self.url).data['results']]

        middle = create('Middle')
        first = create('First')
        self.assertEqual(titles(), ['First', 'Middle', 'Fourier'])
        self.client.patch(self.detail, {'checked': True}, format='json')
        move = self.detail + 'move/'
        for invalid in [0, 4]:
            self.assertEqual(self.client.post(move, {'priority': invalid}, format='json').status_code, 400)
        self.assertEqual(self.client.post(move, {'priority': 1}, format='json').status_code, 204)
        self.assertEqual(titles(), ['Fourier', 'First', 'Middle'])
        self.assertTrue(self.client.get(self.url).data['results'][0]['checked'])
        self.client.force_authenticate(self.other)
        create('Private')
        self.assertEqual(self.client.post(move, {'priority': 1}, format='json').status_code, 404)
        self.client.force_authenticate(self.owner)
        self.client.delete(f'{self.url}{first}/')
        self.assertEqual(self.client.post(move, {'priority': 2}, format='json').status_code, 204)
        self.assertEqual(titles(), ['Middle', 'Fourier'])
        self.client.post(self.url + 'complete/', {'ids': [self.detail.split('/')[-2]]}, format='json')
        self.assertEqual(self.client.post(move, {'priority': 1}, format='json').status_code, 404)
        self.client.patch(self.detail, {'checked': False}, format='json')
        self.assertEqual(titles(), ['Fourier', 'Middle'])
        self.assertEqual(self.client.get(self.url).data['results'][1]['id'], middle)

    def test_priority_across_pages(self):
        for i in range(20):
            self.client.post(self.url, {'title': str(i)}, format='json')
        self.assertEqual(self.client.post(self.detail + 'move/', {'priority': 1}, format='json').status_code, 204)
        self.assertEqual(self.client.get(self.url).data['results'][0]['title'], 'Fourier')
        self.assertEqual(self.client.get(self.url + '?page=2').data['results'][0]['title'], '0')

    def test_subtasks_are_private_independent_and_follow_their_task(self):
        from .models import Subtask
        path = self.detail + 'subtasks/'
        self.assertEqual(self.client.post(path, {'title': ' '}, format='json').status_code, 400)
        result = self.client.post(path, {'title': 'Learn'}, format='json')
        self.assertEqual(result.status_code, 201)
        child = str(result.data['subtasks'][0]['id']) + '/'
        self.assertEqual(self.client.patch(path + child, {'title': 'Read', 'checked': True},
                                           format='json').status_code, 200)
        task = self.client.get(self.detail).json()
        self.assertFalse(task['checked'])
        self.assertTrue(task['subtasks'][0]['checked'])
        self.assertEqual(task['subtasks'][0]['title'], 'Read')
        self.client.force_authenticate(self.other)
        other = self.client.post(self.url, {'title': 'Other'}, format='json')
        separate = self.url + str(other.data['id']) + '/subtasks/' + child
        self.assertEqual(self.client.delete(separate).status_code, 404)
        self.assertEqual(self.client.post(path, {'title': 'No'}, format='json').status_code, 404)
        self.assertEqual(self.client.patch(path + child, {'checked': False}, format='json').status_code, 404)
        self.client.force_authenticate(self.owner)
        self.client.patch(self.detail, {'checked': True}, format='json')
        self.client.post(self.url + 'complete/', {'ids': [task['id']]}, format='json')
        self.assertEqual(self.client.get(self.url + '?status=completed').json()['results'][0]['subtasks'],
                         task['subtasks'])
        self.assertEqual(self.client.delete(path + child).status_code, 200)
        self.client.post(path, {'title': 'Write'}, format='json')
        self.client.delete(self.detail)
        self.assertFalse(Subtask.objects.exists())
