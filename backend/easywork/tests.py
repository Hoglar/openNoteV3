import json
import random
from copy import deepcopy

from django.test import TestCase, Client
from rest_framework.test import APIClient

from accounts.models import User
from books.models import Book
from notes.models import Note
from .models import Star, Placement, Connection, Practice
from .services import choose_position


class EasyWorkTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(display_name='Ada')
        self.reader = User.objects.create_user(display_name='Linus')
        self.client = APIClient()
        self.client.force_authenticate(self.owner)
        self.payload = {'title': 'Integrasjon', 'theory': r'## Teori $x^2$', 'exercises': [
            {'id': 'one', 'prompt': r'$$\int 2x\,dx$$', 'answer': '$x^2+C$'},
            {'id': 'two', 'prompt': 'Neste oppgave', 'answer': ''},
        ]}
        result = self.client.post('/api/stars/', self.payload, format='json')
        self.assertEqual(result.status_code, 201, result.data)
        self.star = Star.objects.get(pk=result.data['id'])

    def borrow(self, star=None):
        self.client.force_authenticate(self.reader)
        return self.client.post('/api/map/', {'star': str((star or self.star).id)}, format='json')

    def test_shared_book_point_is_local_to_map(self):
        book = Book.objects.create(title='System design', author='A', identity='test')
        other = self.client.post('/api/stars/', {'title': 'Scaling'}, format='json').data['id']
        first = f'/api/map/{self.star.pk}/books/{book.pk}/'
        second = f'/api/map/{other}/books/{book.pk}/'
        point, = self.client.post(first).json()
        self.assertEqual(point['topics'], [str(self.star.pk)])
        self.assertEqual(self.client.post(first).json(), [point])
        both = [{**point, 'topics': [str(self.star.pk), str(other)]}]
        self.assertEqual(self.client.post(second).json(), both)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/map/', {'owner': self.owner.pk}).json()['books'], both)
        self.assertEqual(self.client.post(first).status_code, 403)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.post(first).status_code, 404)
        self.borrow()
        self.assertEqual(self.client.delete(first).status_code, 404)
        self.assertEqual(self.client.get('/api/map/').json()['books'], [])
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.delete(second).json(), [point])
        self.client.delete(f'/api/map/{self.star.pk}/')
        self.assertEqual(self.client.get('/api/map/').json()['books'], [])
        self.client.post('/api/map/', {'star': str(self.star.pk)}, format='json')
        self.assertEqual(self.client.get('/api/map/').json()['books'], [])
        self.assertEqual(self.client.post(first).json(), [point])
        self.star.delete()
        self.assertEqual(self.client.get('/api/map/').json()['books'], [])
        self.assertTrue(Book.objects.filter(pk=book.pk).exists())

    def test_summary_queries_do_not_load_star_bodies(self):
        for i in range(5):
            star = Star.objects.create(owner=self.reader, title=str(i))
            Placement.objects.create(owner=self.owner, star=star, x=10, y=20)
        self.client.force_authenticate(None)
        with self.assertNumQueries(6):  # Four SELECTs plus the test transaction savepoint pair.
            sky = self.client.get('/api/map/', {'owner': self.owner.pk}).json()
        self.assertEqual(len(sky['entries']), 6)
        first = sky['entries'][0]['star']
        self.assertEqual(first['exercise_count'], 2)
        self.assertNotIn('exercises', first)
        self.assertNotIn('theory', first)
        self.assertEqual(sky['entries'][1]['star']['exercise_count'], 0)
        self.assertNotIn('light', sky['entries'][0])
        with self.assertNumQueries(2):
            rows = self.client.get('/api/stars/').json()['results']
        self.assertIn(first, rows)
        sample = Star.summaries().get(pk=self.star.pk)
        self.assertTrue({'exercises', 'theory'} <= sample.get_deferred_fields())
        detail = self.client.get(f'/api/stars/{self.star.pk}/').json()
        self.assertEqual(detail['exercises'], self.payload['exercises'])

    def test_exercise_size_limit_counts_utf8_bytes(self):
        exercises = [{'id': str(i), 'prompt': 'å' * 9000, 'answer': ''} for i in range(8)]
        size = len(json.dumps(exercises, ensure_ascii=False, separators=(',', ':')).encode('utf-8'))
        exercises[0]['answer'] = 'x' * (150_000 - size)
        url = f'/api/stars/{self.star.id}/'
        self.assertEqual(self.client.patch(url, {'exercises': exercises}, format='json').status_code, 200)
        exercises[0]['answer'] += 'x'
        response = self.client.patch(url, {'exercises': exercises}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('150 kB', str(response.data['exercises']))

    def complete(self, exercise='one'):
        self.star.refresh_from_db()
        return self.client.post(f'/api/stars/{self.star.id}/practice/', {'exercise_id': exercise, 'revision': self.star.updated_at.isoformat()}, format='json')

    def test_public_content_and_stable_personal_coordinates(self):
        first = self.client.get('/api/map/').json()['entries'][0]
        self.assertEqual(self.borrow().status_code, 200)
        own = self.client.get('/api/map/').json()['entries'][0]
        self.assertNotEqual((first['x'], first['y']), (own['x'], own['y']))
        self.assertEqual(self.client.get('/api/map/').json()['entries'][0], own)
        self.client.force_authenticate(None)
        response = self.client.get(f'/api/map/?owner={self.owner.id}')
        self.assertEqual(response.json()['entries'][0], first)
        self.assertNotIn('practice', response.json())
        self.assertEqual(self.client.get(f'/api/stars/{self.star.id}/').status_code, 200)
        self.assertEqual(self.client.post('/api/stars/', self.payload, format='json').status_code, 403)
        self.assertEqual(self.client.get(f'/api/stars/{self.star.id}/practice/').status_code, 403)

    def test_borrow_tracks_owner_edits_and_forbids_reader_edits(self):
        self.borrow()
        detail = f'/api/stars/{self.star.id}/'
        self.assertEqual(self.client.patch(detail, {'theory': 'Hacked'}, format='json').status_code, 403)
        self.assertEqual(self.client.delete(detail).status_code, 403)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.patch(detail, {'theory': 'Ny teori'}, format='json').status_code, 200)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.get(detail).json()['theory'], 'Ny teori')
        self.assertEqual(Star.objects.count(), 1)

    def test_remove_and_restore_preserves_position_progress_but_not_edges(self):
        neighbor = Star.objects.create(owner=self.owner, title='Nabo', theory='Teori')
        self.borrow(); self.borrow(neighbor)
        before = self.client.get('/api/map/').json()['entries']
        connection = self.client.post('/api/connections/', {'source': str(self.star.id), 'target': str(neighbor.id)}, format='json')
        self.assertEqual(connection.status_code, 200)
        self.assertEqual(self.complete().status_code, 200)
        self.assertEqual(self.client.delete(f'/api/map/{self.star.id}/').status_code, 204)
        self.assertTrue(Star.objects.filter(pk=self.star.id).exists())
        self.assertTrue(Placement.objects.get(owner=self.owner, star=self.star).active)
        self.assertEqual(Connection.objects.count(), 0)
        self.assertEqual(Practice.objects.count(), 1)
        self.assertEqual(self.complete('two').status_code, 400)
        self.borrow()
        restored = self.client.get('/api/map/').json()['entries']
        self.assertGreater(restored[0].pop('light'), 0.99)
        self.assertEqual(restored, before)
        self.assertEqual(self.complete().json()['repetitions'], 1)

    def test_original_deletion_cascades_references_not_neighbors_or_notes(self):
        neighbor = Star.objects.create(owner=self.owner, title='Nabo', theory='Teori')
        self.borrow(); self.borrow(neighbor); self.complete()
        self.client.post('/api/connections/', {'source': str(self.star.id), 'target': str(neighbor.id)}, format='json')
        note = Note.objects.create(owner=self.reader, title='Logg', body='Behold teksten')
        note.stars.add(self.star, neighbor)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.delete(f'/api/stars/{self.star.id}/').status_code, 204)
        self.assertFalse(Placement.objects.filter(star_id=self.star.id).exists())
        self.assertEqual(Connection.objects.count(), 0)
        self.assertEqual(Practice.objects.count(), 0)
        self.assertEqual(note.stars.get(), neighbor)
        self.assertTrue(Star.objects.filter(pk=neighbor.id).exists())
        note.refresh_from_db(); self.assertEqual(note.body, 'Behold teksten')

    def test_private_idempotent_progress_and_new_round(self):
        self.borrow()
        first = self.complete().json()
        self.assertEqual(first['completed'], ['one'])
        self.assertEqual(first['repetitions'], 1)
        self.assertEqual(self.complete().json(), first)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.get(f'/api/stars/{self.star.id}/practice/').json()['completed'], [])
        self.client.force_authenticate(self.reader)
        reset = self.client.post(f'/api/stars/{self.star.id}/practice/', {'reset': True}, format='json').json()
        self.assertEqual(reset['completed'], [])
        self.assertEqual(reset['repetitions'], 1)
        self.assertEqual(self.complete().json()['repetitions'], 2)
        self.assertEqual(self.complete('missing').status_code, 400)
        self.assertIn('no-store', self.client.get(f'/api/stars/{self.star.id}/practice/')['Cache-Control'])

    def test_changed_exercise_invalidates_only_its_completion(self):
        self.borrow(); self.complete(); self.complete('two')
        stale_revision = self.star.updated_at.isoformat()
        self.client.force_authenticate(self.owner)
        exercises = deepcopy(self.payload['exercises']); exercises[0]['answer'] = 'Oppdatert fasit'
        self.client.patch(f'/api/stars/{self.star.id}/', {'exercises': exercises}, format='json')
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.get(f'/api/stars/{self.star.id}/practice/').json()['completed'], ['two'])
        self.assertEqual(self.client.post(f'/api/stars/{self.star.id}/practice/', {'exercise_id': 'one', 'revision': stale_revision}, format='json').status_code, 400)
        self.assertEqual(self.complete().json()['repetitions'], 3)

    def test_neutral_connections_are_undirected_and_owned_by_map_owner(self):
        self.borrow()
        other = Star.objects.create(owner=self.owner, title='Nabo', theory='Teori')
        payload = {'source': str(self.star.id), 'target': str(other.id)}
        self.assertEqual(self.client.post('/api/connections/', payload, format='json').status_code, 400)
        self.borrow(other)
        edge = self.client.post('/api/connections/', payload, format='json').json()
        reverse = self.client.post('/api/connections/', {'source': payload['target'], 'target': payload['source']}, format='json').json()
        self.assertEqual(edge, reverse)
        self.assertEqual(edge['relation'], 'related')
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.delete(f'/api/connections/{edge["id"]}/').status_code, 404)
        self.assertEqual(self.client.delete(f'/api/map/{other.id}/').status_code, 404)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.delete(f'/api/connections/{edge["id"]}/').status_code, 204)

    def test_directed_connection_from_both_ends(self):
        path = '/api/connections/'
        star = str(self.star.pk)
        new = self.client.post('/api/stars/', {'title': 'Fourier', 'connect_to': star,
                                               'relation': 'builds_on'}, format='json').json()['id']
        edge, = self.client.get('/api/map/').json()['connections']
        self.assertEqual(edge['relation'], 'builds_on' if edge['source'] == new else 'foundation_for')
        pair = {'source': star, 'target': new}
        for payload in [pair, {**pair, 'relation': 'foundation_for'},
                        {'source': new, 'target': star, 'relation': 'builds_on'}]:
            self.assertEqual(self.client.post(path, payload, format='json').json(), edge)
        flipped = self.client.post(path, {**pair, 'relation': 'builds_on'}, format='json').json()
        self.assertNotEqual(flipped['relation'], edge['relation'])
        self.assertEqual(flipped['id'], edge['id'])
        self.assertEqual(self.client.post(path, {**pair, 'relation': 'bad'}, format='json').status_code, 400)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.post(path, {**pair, 'relation': 'related'}, format='json').status_code, 400)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.get('/api/map/').json()['connections'], [flipped])
        self.client.post(path, {**pair, 'relation': 'related'}, format='json')
        self.assertEqual(Connection.objects.get().relation, 'related')

    def test_invalid_relation_rejected_before_creation(self):
        for extra in [{'connect_to': str(self.star.pk), 'relation': 'unknown'}, {'relation': 'related'}]:
            result = self.client.post('/api/stars/', {'title': 'Invalid', **extra}, format='json')
            self.assertEqual(result.status_code, 400)
        self.assertEqual(Star.objects.count(), 1)

    def test_validation_limits_and_profile_gate(self):
        for exercises in [[{'id': 'one', 'prompt': 'x'}], [self.payload['exercises'][0]] * 2, ['bad'], {'bad': 'data'}]:
            result = self.client.post('/api/stars/', {**self.payload, 'exercises': exercises}, format='json')
            self.assertEqual(result.status_code, 400, result.data)
        self.assertEqual(self.client.post('/api/stars/', {**self.payload, 'title': 'x'*121}, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/map/', {'star': 'invalid'}, format='json').status_code, 400)
        for path in ['/api/map/', '/api/connections/', f'/api/stars/{self.star.id}/practice/']:
            self.assertEqual(self.client.post(path, [['bad']], format='json').status_code, 400)
        unnamed = User.objects.create_user()
        self.client.force_authenticate(unnamed)
        self.assertEqual(self.client.post('/api/stars/', self.payload, format='json').status_code, 403)
        self.assertEqual(Star.objects.count(), 1)

    def test_csrf_required_for_session_writes(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.owner, backend='allauth.account.auth_backends.AuthenticationBackend')
        self.assertEqual(client.post('/api/stars/', self.payload, content_type='application/json').status_code, 403)
        token = client.get('/api/auth/session/').json()['csrfToken']
        self.assertEqual(client.post('/api/stars/', self.payload, content_type='application/json', HTTP_X_CSRFTOKEN=token).status_code, 201)

    def test_cluster_spreads_locally_when_crowded(self):
        near = Placement(x=50, y=50)
        rng = random.Random(19)
        points = [(50, 50)]
        for _ in range(10):
            x, y = choose_position(points, near, rng)
            for a, b in points:
                self.assertGreaterEqual(((x-a)*10)**2 + ((y-b)*6.5)**2, 55**2)
            self.assertLessEqual(max(abs(x-50), abs(y-50)), 22)
            points.append((x, y))
        self.assertTrue(any(max(abs(x-50), abs(y-50)) > 9 for x, y in points))

    def test_map_limit_rolls_back_creation(self):
        stars = [Star(owner=self.owner, title=f'Tema {i}', theory='Teori') for i in range(199)]
        Star.objects.bulk_create(stars)
        Placement.objects.bulk_create([Placement(owner=self.owner, star=star, x=10, y=10) for star in stars])
        self.assertEqual(self.client.post('/api/stars/', self.payload, format='json').status_code, 400)
        self.assertEqual(Star.objects.count(), 200)

    def test_connected_creation_requires_active_source_in_own_map(self):
        self.client.force_authenticate(self.reader)
        payload = {'title': 'Matte', 'connect_to': str(self.star.pk)}
        self.assertEqual(self.client.post('/api/stars/', payload, format='json').status_code, 400)
        self.assertEqual(Star.objects.count(), 1)
        original = self.borrow().json()['entries'][0]
        result = self.client.post('/api/stars/', payload, format='json')
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data['theory'], '')
        self.assertEqual(result.data['exercises'], [])
        sky = self.client.get('/api/map/').json()
        self.assertEqual(sky['entries'][0], original)
        new = sky['entries'][1]
        self.assertLessEqual(abs(new['x'] - original['x']), 14)
        self.assertLessEqual(abs(new['y'] - original['y']), 14)
        edge = Connection.objects.get(owner=self.reader)
        self.assertEqual({str(edge.source_id), str(edge.target_id)}, {str(self.star.pk), result.data['id']})
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.patch(f'/api/stars/{self.star.pk}/', payload, format='json').status_code, 400)

    def test_private_light_decays_and_reaches_only_direct_neighbours(self):
        from datetime import timedelta
        from django.utils import timezone

        source = str(self.star.pk)
        for title in ['Matte', 'Algebra']:
            source = self.client.post('/api/stars/', {'title': title, 'connect_to': source}, format='json').data['id']
        self.complete()
        Practice.objects.update(completed_at=timezone.now() - timedelta(days=7))
        entries = self.client.get('/api/map/').json()['entries']
        self.assertAlmostEqual(entries[0]['light'], 0.5, places=4)
        self.assertAlmostEqual(entries[1]['light'], 0.1, places=4)
        self.assertNotIn('light', entries[2])
        for viewer in [self.reader, None]:
            self.client.force_authenticate(viewer)
            public = self.client.get(f'/api/map/?owner={self.owner.pk}').json()
            self.assertFalse(any('light' in entry for entry in public['entries']))

    def test_book_topics_and_unlink_all_only_affect_own_map(self):
        book = Book.objects.create(title='Design', author='A', identity='edition')
        url = f'/api/map/books/{book.pk}/'
        first = f'/api/map/{self.star.pk}/books/{book.pk}/'
        other = self.client.post('/api/stars/', {'title': 'Scaling'}, format='json').data['id']
        self.client.post(first)
        self.client.post(f'/api/map/{other}/books/{book.pk}/')
        self.assertEqual(len(self.client.get(url).json()), 2)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.borrow()
        self.assertEqual(self.client.get(url).json(), [])
        self.assertEqual(self.client.delete(url).status_code, 404)
        self.client.post(first)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual(self.client.get('/api/map/').json()['books'], [])
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.get(url).json(), [{'id': str(self.star.pk), 'title': 'Integrasjon'}])
