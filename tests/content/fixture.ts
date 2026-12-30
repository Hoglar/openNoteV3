import { expect } from '@playwright/test';
import type { Page as BrowserPage } from '@playwright/test';
import type { Note, Star, Comment } from '../../src/shared/api';

export const author = { id: 'author', displayName: 'Ada' };
export const now = '2026-11-07T08:00:00Z';
export const example: Star = { id: 'star-1', title: 'Integrasjon', owner: author, theory: '## Kort repetisjon\n\n$$\\int 2x\\,dx = x^2+C$$', updated_at: now,
  exercises: [{ id: 'one', prompt: 'Finn integralet av $2x$.', answer: '$x^2+C$' }, { id: 'two', prompt: 'Finn integralet av $3x^2$.', answer: '$x^3+C$' }] };
export const emptyPage = (results: unknown[]) => ({ count: results.length, results, next: null, previous: null });

// Stateful API mocks exercise UI behavior; the corresponding business rules use PostgreSQL tests.
export async function fixture(page: BrowserPage, signedIn = true) {
  const views = new Map<string, number>();
  const notes: Note[] = []; const stars: Star[] = [structuredClone(example), { ...structuredClone(example), id: 'star-2', title: 'Fourier-rekker' }];
  const comments: Comment[] = []; const completed: string[] = []; let repetitions = 0;
  let entries = stars.map((star, index) => ({ star: { ...star, exercise_count: star.exercises.length }, x: 15 + index * 25, y: 28 + index * 25 }));
  let connections = [{ id: 1, relation: 'related', source: 'star-1', target: 'star-2' }];
  let failSave = false;
  await page.route('**/api/**', async route => {
    const request = route.request(); const url = new URL(request.url()); const path = url.pathname; const method = request.method();
    if (path.startsWith('/api/traffic/')) return route.fulfill({ status: 204 });
    const body = method === 'POST' || method === 'PATCH' ? request.postDataJSON() : null;
    const ok = (json: unknown, status = 200) => route.fulfill({ json, status });
    if (method !== 'GET') expect(request.headers()['x-csrftoken']).toBe('test-csrf');
    if (path === '/api/auth/session/') return ok({ user: signedIn ? { ...author, needsDisplayName: false } : null, csrfToken: 'test-csrf', providers: [] });
    if (path === '/api/map/') {
      if (method === 'POST' && !entries.some(e => e.star.id === body.star)) { const star = stars.find(s => s.id === body.star)!; entries.push({ star: { ...star, exercise_count: star.exercises.length }, x: 30, y: 30 }); }
      return ok({ owner: author, entries, connections });
    }
    if (/^\/api\/map\/[^/]+\/$/.test(path) && method === 'DELETE') { const id = path.split('/')[3]; entries = entries.filter(e => e.star.id !== id); connections = connections.filter(c => c.source !== id && c.target !== id); return route.fulfill({ status: 204 }); }
    if (path === '/api/connections/' && method === 'POST') {
      const edge = { id: 3, source: body.source, target: body.target, relation: body.relation };
      connections = connections.filter(c => ![c.source, c.target].includes(body.source) || ![c.source, c.target].includes(body.target));
      connections.push(edge);
      return ok(edge);
    }
    if (path.startsWith('/api/connections/') && method === 'DELETE') {
      connections = connections.filter(edge => path !== `/api/connections/${edge.id}/`);
      return route.fulfill({ status: 204 });
    }
    if (path === '/api/map-owners/') return ok(emptyPage([author]));
    if (path === '/api/stars/') {
      if (method === 'POST') { if (body.connect_to) connections.push({ id: 2, source: 'star-new', target: body.connect_to, relation: body.relation }); const star = { ...body, id: 'star-new', owner: author, updated_at: now }; stars.push(star); entries.push({ star: { ...star, exercise_count: star.exercises.length }, x: 60, y: 40 }); return ok(star, 201); }
      return ok(emptyPage(stars.filter(s => s.title.toLowerCase().includes((url.searchParams.get('q') || '').toLowerCase())).map(s => ({ ...s, exercise_count: s.exercises.length }))));
    }
    const starRoute = path.match(/^\/api\/stars\/([^/]+)\/(practice\/)?$/);
    if (starRoute) {
      const star = stars.find(s => s.id === starRoute[1]);
      if (!star) return ok({}, 404);
      if (starRoute[2]) {
        if (body?.reset) completed.length = 0;
        else if (method === 'POST' && !completed.includes(body.exercise_id)) { completed.push(body.exercise_id); repetitions++; expect(body.revision).toBe(now); }
        return ok({ completed, repetitions, last_practiced: repetitions ? now : null });
      }
      if (method === 'PATCH') Object.assign(star, body);
      return ok(star);
    }
    if (path === '/api/notes/topics/') return ok(['utvikling', 'matematikk']);
    if (path === '/api/notes/') {
      if (method === 'POST') {
        if (failSave) return ok({ detail: 'Midlertidig feil' }, 503);
        const note = { ...body, id: '11111111-1111-4111-8111-111111111111', owner: author, updated_at: now, stars: stars.filter(s => body.star_ids.includes(s.id)) };
        notes.push(note); return ok(note, 201);
      }
      const q = (url.searchParams.get('q') || '').toLowerCase(); const tags = url.searchParams.getAll('tag');
      return ok(emptyPage(notes.filter(n => (n.title + n.body).toLowerCase().includes(q) && tags.every(tag => n.tags.includes(tag)))
        .map(({ id, title, owner, tags, updated_at, body, pinned }) => ({
          id, title, owner, tags, updated_at, pinned, excerpt: body.slice(0, 300), view_count: views.get(id) ?? 0,
        }))));
    }
    const viewRoute = path.match(/^\/api\/notes\/([^/]+)\/views\/$/);
    if (viewRoute && method === 'POST') {
      const id = viewRoute[1];
      views.set(id, (views.get(id) ?? 0) + 1);
      return route.fulfill({ status: 204 });
    }
    const commentRoute = path.match(/^\/api\/notes\/[^/]+\/comments\/(?:([^/]+)\/)?$/);
    if (commentRoute) {
      if (method === 'POST') { const comment = { ...body, id: 'comment-1', owner: author, created_at: now, updated_at: now }; comments.push(comment); return ok(comment, 201); }
      if (method === 'PATCH') { const comment = comments.find(c => c.id === commentRoute[1])!; Object.assign(comment, body); return ok(comment); }
      if (method === 'DELETE') { comments.splice(comments.findIndex(c => c.id === commentRoute[1]), 1); return route.fulfill({ status: 204 }); }
      return ok(emptyPage(comments));
    }
    const noteRoute = path.match(/^\/api\/notes\/([^/]+)\/$/);
    if (noteRoute) {
      const note = notes.find(n => n.id === noteRoute[1]); if (!note) return ok({}, 404);
      if (method === 'PATCH') Object.assign(note, body, { stars: stars.filter(s => body.star_ids.includes(s.id)) });
      if (method === 'DELETE') { notes.splice(notes.indexOf(note), 1); return route.fulfill({ status: 204 }); }
      return ok(note);
    }
    throw new Error(`Unmocked request: ${method} ${path}`);
  });
  return { notes, stars, failSave: (value: boolean) => { failSave = value; } };
}

export async function editorPreview(page: BrowserPage, label: string, mobile: boolean) {
  if (mobile) await page.getByRole('group', { name: `${label}: view` }).getByRole('button', { name: 'Preview', exact: true }).click();
}
