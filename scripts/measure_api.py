"""Local benchmark. Start disposable PostgreSQL and Gunicorn on private Unix sockets."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from http.client import HTTPConnection
import json
from math import ceil
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import monotonic, sleep

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / 'backend'
ROUTES = ['notes', 'map', 'books', 'todos', 'habits']
EXPECTED = {'notes': ('results', 20), 'map': ('entries', 50), 'books': ('results', 20),
            'todos': ('results', 20), 'habits': ('habits', 10)}


def seed():
    from django.core.management import call_command
    from django.test import Client
    from accounts.models import User
    from books.models import Book
    from easywork.models import Placement, Star
    from habits.calendar import today
    from habits.models import Entry, Habit
    from notes.models import Note
    from todos.models import Task

    call_command('migrate', interactive=False, verbosity=0)
    users = [User.objects.create_user(display_name=f'Example{i}') for i in range(100)]
    Book.objects.bulk_create([Book(title=f'Book {i}', author='Demo', identity=str(i)) for i in range(500)])
    Note.objects.bulk_create([Note(owner=user, title=f'Note {i}', body='Demo ' * 200)
                              for user in users for i in range(20)])
    Task.objects.bulk_create([Task(owner=user, title=f'Task {i}', position=i)
                              for user in users for i in range(30)])
    stars = Star.objects.bulk_create([Star(title=f'Topic {i}', owner=users[0]) for i in range(50)])
    Placement.objects.bulk_create([Placement(owner=user, star=star, x=i+10, y=i+10)
                                   for user in users for i, star in enumerate(stars)])
    now = today()
    habits = Habit.objects.bulk_create([Habit(owner=user, name=f'Habit {i}', start=now-timedelta(days=90),
                                              frequency='daily', kind='check')
                                        for user in users for i in range(10)])
    Entry.objects.bulk_create([Entry(habit=h, date=now-timedelta(days=i), marked=True)
                               for h in habits for i in range(0, 30, 2)])
    cookies = []
    for user in users:
        client = Client()
        client.force_login(user)
        cookies.append('sessionid=' + client.cookies['sessionid'].value)
    return cookies


class LocalHTTP(HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX)
        self.sock.settimeout(10)
        self.sock.connect(self.socket_path)


def measure(path, cookies):
    def request(index, route):
        conn = LocalHTTP('localhost', timeout=10)
        conn.socket_path = path
        start = monotonic()
        try:
            conn.request('GET', f'/api/{route}/', headers={'Cookie': cookies[index]})
            response = conn.getresponse()
            body = response.read()
            elapsed = (monotonic() - start) * 1000
            if response.status != 200 or not body:
                raise RuntimeError(f'{route}: HTTP {response.status}')
            field, count = EXPECTED[route]
            if len(json.loads(body)[field]) != count:
                raise RuntimeError(f'Unexpected sample size for {route}')
            return route, elapsed, len(body)
        finally:
            conn.close()

    for route in ROUTES:
        request(0, route)
    for clients in [1, 20, 100]:
        def visit(index):
            sleep(index / clients)
            samples = []
            for step in range(60 if clients > 1 else 100):
                if step and clients > 1:
                    sleep(1)
                route = ROUTES[(index + step) % len(ROUTES)]
                samples.append(request(index, route))
            return samples

        results = defaultdict(list)
        start = monotonic()
        with ThreadPoolExecutor(max_workers=clients) as pool:
            for visit_results in pool.map(visit, range(clients)):
                for route, elapsed, size in visit_results:
                    results[route].append((elapsed, size))
        seconds = monotonic() - start
        print(f'{clients} users, {sum(map(len, results.values())) / seconds:.1f} req/s')
        for route, samples in results.items():
            times = sorted(ms for ms, _ in samples)
            n = len(times)
            print(f'{route:8} n={n} p50={times[ceil(n*.5)-1]:.1f} p95={times[ceil(n*.95)-1]:.1f} ms '
                  f'mean={sum(size for _, size in samples)/n/1000:.1f} kB')


def main(work):
    # Never inherit a project database, secrets or listener settings.
    for key in list(os.environ):
        if key not in ('PATH', 'LD_LIBRARY_PATH'):
            del os.environ[key]
    os.environ.update(DJANGO_SETTINGS_MODULE='config.settings',
                      DJANGO_ENV='local', DJANGO_SECRET_KEY=secrets.token_hex(40),
                      PYTHON_DOTENV_DISABLED='1', POSTGRES_HOST=work, POSTGRES_PORT='5432',
                      POSTGRES_USER='postgres', POSTGRES_DB='postgres')
    sys.path.insert(0, str(BACKEND))
    import django
    django.setup()
    from django.conf import settings
    if settings.DATABASES['default']['HOST'] != work:
        raise RuntimeError('Expected disposable database')
    cookies = seed()
    path = work + '/api.sock'
    command = [sys.executable, '-m', 'gunicorn', '-c', str(ROOT/'deploy/gunicorn.conf.py'),
               '--bind', 'unix:' + path, 'config.wsgi:application']
    server = subprocess.Popen(command, cwd=BACKEND)
    try:
        for _ in range(200):
            if Path(path).is_socket():
                break
            if server.poll() is not None:
                raise RuntimeError('Gunicorn failed')
            sleep(.05)
        measure(path, cookies)
    finally:
        server.terminate()
        server.wait(timeout=40)


if __name__ == '__main__':
    with TemporaryDirectory(prefix='on-perf-', dir='/tmp') as directory:
        pg = ['pg_ctl', '-D', directory + '/data']
        subprocess.run(['initdb', '-U', 'postgres', '-D', directory + '/data',
                        '--locale=C.UTF-8', '--auth=trust'], check=True, stdout=subprocess.DEVNULL)
        subprocess.run([*pg, '-l', directory + '/postgres.log', '-o',
                        f"-k {directory} -c listen_addresses='' -p 5432", '-w', 'start'], check=True)
        try:
            main(directory)
        finally:
            subprocess.run([*pg, '-m', 'fast', '-w', 'stop'], check=True)
