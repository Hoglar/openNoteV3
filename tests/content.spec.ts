import { test, expect } from '@playwright/test';
import type { Page as BrowserPage } from '@playwright/test';
import type { Note, Star, Comment } from '../src/shared/api';

const author = { id: 'author', displayName: 'Ada' };
const now = '2026-11-07T08:00:00Z';
const example: Star = { id: 'star-1', title: 'Integrasjon', owner: author, theory: '## Kort repetisjon\n\n$$\\int 2x\\,dx = x^2+C$$', updated_at: now,
  exercises: [{ id: 'one', prompt: 'Finn integralet av $2x$.', answer: '$x^2+C$' }, { id: 'two', prompt: 'Finn integralet av $3x^2$.', answer: '$x^3+C$' }] };
const emptyPage = (results: unknown[]) => ({ count: results.length, results, next: null, previous: null });

async function fixture(page: BrowserPage, signedIn = true) {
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

async function editorPreview(page: BrowserPage, label: string, mobile: boolean) {
  if (mobile) await page.getByRole('group', { name: `${label}: view` }).getByRole('button', { name: 'Preview', exact: true }).click();
}

// Stateful API mocks exercise UI behavior; the corresponding business rules use PostgreSQL tests.
test('retrying the star picker preserves the note draft without publishing', async ({ page }) => {
  const state = await fixture(page);
  let searches = 0;
  let publications = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/notes/') publications++;
  });
  await page.route('**/api/stars/?**', route => {
    searches++;
    if (searches === 1) return route.fulfill({ status: 503, json: { detail: 'Search unavailable' } });
    return route.fallback();
  });
  await page.goto('/notes/new');
  await page.getByLabel('Title', { exact: true }).fill('Private draft');
  await page.getByLabel('Note text', { exact: true }).fill('Still writing');
  await page.getByText('Links', { exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Find stars' }).click();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('checkbox', { name: 'Integrasjon' })).toBeVisible();
  await expect(page).toHaveURL('/notes/new');
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Private draft');
  await expect(page.getByLabel('Note text', { exact: true })).toHaveValue('Still writing');
  expect(searches).toBe(2);
  expect(publications).toBe(0);
  expect(state.notes).toHaveLength(0);
});

test('Enter in star search keeps the draft until explicit publication', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/notes/new');
  await page.getByLabel('Title', { exact: true }).fill('My draft');
  await page.getByLabel('Note text', { exact: true }).fill('Still writing');
  await page.getByText('Links', { exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Find stars' }).click();
  const search = page.getByLabel('Search stars');
  await search.fill('Fourier');
  await expect(page.getByRole('checkbox', { name: /Fourier/ })).toBeVisible();
  await search.press('Enter');
  await expect(search).toBeFocused();
  await page.getByRole('checkbox', { name: /Fourier/ }).check();
  await expect(page.getByLabel('Note text', { exact: true })).toHaveValue('Still writing');
  expect(state.notes).toHaveLength(0);
  await page.getByRole('button', { name: 'Publish note' }).press('Enter');
  await expect(page).toHaveURL('/notes/11111111-1111-4111-8111-111111111111');
  expect(state.notes).toHaveLength(1);
});

test('note cards flow across the board and count only opened notes', async ({ page }, testInfo) => {
  const { notes } = await fixture(page, false);
  for (let i = 0; i < 9; i++) {
    notes.push({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, title: i === 1 ? 'X'.repeat(160) : `Study notes ${i}`,
      owner: author, updated_at: now, stars: [],
      body: i === 0 ? 'One short idea.' : 'A longer note about the seasons. '.repeat(10),
      tags: i === 0 ? ['earth', 'sky', 'orbit', 'z'.repeat(40)] : [],
    });
  }
  await page.goto('/notes');
  const cards = page.locator('.note-card');
  const first = cards.first();
  await expect(cards).toHaveCount(notes.length);
  await expect(first).toContainText('One short idea.');
  await expect(first).toContainText('0 views');
  const tone = await first.getAttribute('data-tone');
  const layout = await cards.evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()));
  expect(layout[1].x > layout[0].x).toBe(testInfo.project.name === 'desktop');
  expect(layout[1].height).toBeGreaterThan(layout[0].height);
  expect(await cards.evaluateAll(items => new Set(items.map(item => getComputedStyle(item).backgroundImage)).size)).toBeGreaterThan(1);
  const title = first.getByRole('link', { name: 'Study notes 0' });
  await title.focus();
  await page.keyboard.press('Tab');
  await expect(first.getByRole('button', { name: 'earth' })).toBeFocused();
  await first.getByRole('button', { name: 'Show 2 more topics' }).press('Enter');
  await expect(first.getByText('z'.repeat(40))).toBeVisible();
  expect(await page.locator('.workspace').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await first.getByRole('button', { name: 'orbit' }).press('Enter');
  await expect(cards).toHaveCount(1);
  await expect(first).toHaveAttribute('data-tone', tone!);
  await expect(first).toContainText('0 views');
  await title.press('Enter');
  await expect(page.getByRole('heading', { name: 'Comments' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to notes' }).click();
  await expect(first).toContainText('1 view');
  await expect(page).toHaveURL('/notes?tag=orbit');
});

test('write, preview, retry, edit and find a note; flat Markdown comments', async ({ page }, testInfo) => {
  const state = await fixture(page); const mobile = testInfo.project.name === 'mobile';
  await page.goto('/notes'); await page.getByRole('link', { name: 'New note' }).click();
  await page.getByLabel('Title', { exact: true }).fill('Min Fourier-logg');
  const markdown = '## Et lite steg\n\nFørste\nAndre\n\n$$\\int_0^\\pi \\sin(x)\\,dx = 2$$\n\n```js\nconst x = 2;\n```';
  await page.getByLabel('Note text', { exact: true }).fill(markdown);
  if (!mobile) {
    const source = page.getByLabel('Note text', { exact: true });
    const splitWidth = (await source.boundingBox())!.width;
    await page.getByRole('button', { name: 'Hide preview' }).press('Enter');
    await expect(page.locator('.editor-preview')).toBeHidden();
    expect((await source.boundingBox())!.width).toBeGreaterThan(splitWidth);
    await expect(source).toHaveValue(markdown);
    const height = (await source.boundingBox())!.height;
    expect(height).toBeGreaterThan(400);
    await source.fill('Linje\n'.repeat(45));
    await expect.poll(async () => (await source.boundingBox())!.height).toBeGreaterThan(height);
    await source.fill(markdown);
    await source.press('Control+End');
    await source.press('Enter');
    await source.pressSequentially('Ny linje');
    await page.getByRole('button', { name: 'Show preview' }).press('Space');
    await expect(page.locator('.editor-preview')).toContainText('Ny linje');
    await source.fill(markdown);
  }
  await editorPreview(page, 'Note text', mobile);
  await expect(page.locator('.editor-preview p br')).toHaveCount(1);
  await expect(page.locator('.editor-preview .katex')).toBeVisible();
  if (mobile) { await page.getByRole('group', { name: 'Note text: view' }).getByRole('button', { name: 'Write', exact: true }).click(); await expect(page.getByLabel('Note text', { exact: true })).toHaveValue(markdown); }
  const topics = page.getByLabel('Topics', { exact: true });
  const titleBox = (await page.getByLabel('Title', { exact: true }).boundingBox())!;
  const topicBox = (await topics.boundingBox())!;
  if (mobile) expect(topicBox.y).toBeGreaterThan(titleBox.y);
  else expect(topicBox.x).toBeGreaterThan(titleBox.x + titleBox.width);
  await topics.fill('utv');
  const suggestion = page.getByRole('option', { name: 'utvikling' });
  if (mobile) await suggestion.tap(); else await suggestion.click();
  await expect(topics).toHaveValue('utvikling');
  await topics.fill('matematikk, uutvik');
  await expect(page.getByRole('option', { name: 'utvikling' })).toBeVisible();
  await topics.press('ArrowDown');
  await topics.press('Enter');
  await expect(topics).toHaveValue('matematikk, utvikling');
  await expect(page).toHaveURL('/notes/new');
  await page.getByText('Links', { exact: true }).press('Enter');
  await page.getByLabel('Topics', { exact: true }).fill('matematikk, fourier');
  await page.getByRole('button', { name: 'Find stars', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Integrasjon' }).check();
  state.failSave(true); await page.getByRole('button', { name: 'Publish note', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Try again'); await expect(page.getByLabel('Note text', { exact: true })).toHaveValue(markdown);
  state.failSave(false); await page.getByRole('button', { name: 'Publish note', exact: true }).click();
  await expect(page).toHaveURL('/notes/11111111-1111-4111-8111-111111111111'); await expect(page.getByRole('heading', { name: 'Min Fourier-logg' })).toBeVisible();
  await expect(page.locator('.reading-content p br')).toHaveCount(1);
  await expect(page.getByRole('link', { name: '✦ Integrasjon' })).toBeVisible();
  await expect(page.getByLabel('New comment', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Add comment' }).press('Enter');
  await expect(page.getByLabel('New comment', { exact: true })).toBeFocused();
  await page.getByLabel('New comment', { exact: true }).fill('**Enig**: $x^2$');
  await page.getByRole('button', { name: 'Post comment' }).click();
  await expect(page.getByLabel('New comment', { exact: true })).toBeHidden();
  await expect(page.locator('.comment .katex')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('detail.png') });
  await page.getByRole('button', { name: 'Edit comment', exact: true }).click();
  await page.getByLabel('Edit comment', { exact: true }).fill('Oppdatert kommentar'); await page.getByRole('button', { name: 'Save comment', exact: true }).click();
  await expect(page.locator('.comment')).toContainText('Oppdatert kommentar');
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => { Reflect.set(window, '__copied', text); } }, configurable: true }); });
  await page.locator('.comment').getByRole('button', { name: 'Copy Markdown' }).click();
  expect(await page.evaluate(() => Reflect.get(window, '__copied'))).toBe('Oppdatert kommentar');
  await page.getByRole('link', { name: 'Edit note', exact: true }).click(); await expect(page.getByLabel('Note text', { exact: true })).toHaveValue(markdown);
  await page.getByLabel('Title', { exact: true }).fill('Fourier – repetert'); await expect(page.getByLabel('Topics', { exact: true })).toHaveValue('matematikk, fourier'); await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await page.getByRole('link', { name: '← Back to notes' }).click();
  await page.getByLabel('Search notes').fill('repetert'); await page.getByLabel('Topics', { exact: true }).fill('matematikk, fourier'); await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('heading', { name: 'Fourier – repetert' })).toBeVisible();
  await expect(page.locator('.note-card')).toContainText('0 views');
  await page.reload(); await expect(page.getByRole('heading', { name: 'Fourier – repetert' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const resultsUrl = page.url();
  await page.getByRole('link', { name: 'Fourier – repetert' }).click();
  await page.reload();
  await page.getByRole('link', { name: '← Back to notes' }).click();
  await expect(page).toHaveURL(resultsUrl);
  await expect(page.getByLabel('Search notes')).toHaveValue('repetert');
  await page.screenshot({ path: testInfo.outputPath('notes.png') });
});

test('unsaved navigation can be cancelled and harmful Markdown stays inert', async ({ page }, testInfo) => {
  await fixture(page); await page.goto('/notes/new');
  await page.getByLabel('Title', { exact: true }).fill('Trygg tekst');
  await page.getByLabel('Note text', { exact: true }).fill('<script>window.pwned=true</script>\n\n![image](https://example.invalid/secret.png)\n\n[bad](javascript:alert(1))\n\n$\\href{javascript:alert(1)}{x}$\n\n$$\n\\begin{aligned}a&=b+c\\\\d&=e+f\\end{aligned}\n$$');
  await editorPreview(page, 'Note text', testInfo.project.name === 'mobile');
  await expect(page.locator('.editor-preview img, .editor-preview script, .editor-preview a[href^="javascript:"]')).toHaveCount(0);
  await expect(page.locator('.editor-preview .katex-display .katex')).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, 'pwned'))).toBeUndefined();
  const easyWork = page.getByRole('link', { name: 'Easy Work', exact: true });
  // React opens this dialog in an effect, which may run after click() resolves.
  // Finish handling each dialog before registering the next response.
  await Promise.all([
    page.waitForEvent('dialog').then(async dialog => {
      expect(dialog.type()).toBe('confirm');
      expect(dialog.message()).toBe('Discard unsaved changes and leave this page?');
      await dialog.dismiss();
    }),
    easyWork.click(),
  ]);
  await expect(page).toHaveURL('/notes/new'); await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Trygg tekst');
  await Promise.all([
    page.waitForEvent('dialog').then(async dialog => {
      expect(dialog.type()).toBe('confirm');
      expect(dialog.message()).toBe('Discard unsaved changes and leave this page?');
      await dialog.accept();
    }),
    easyWork.click(),
  ]);
  await expect(page).toHaveURL('/easy-work');
});

test('map selection, search and per-user exercise rounds', async ({ page }, testInfo) => {
  await fixture(page); await page.goto('/easy-work');
  const star = page.getByRole('button', { name: 'Integrasjon', exact: true });
  await expect(page.locator('.constellations line')).toHaveCount(0);
  await star.focus(); await expect(page.locator('.constellations line')).toHaveCount(1);
  await star.press('Enter');
  const open = page.getByRole('link', { name: /Integrasjon.*Open star/ });
  await expect(open).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Tab');
  await expect(open).toBeFocused();
  await page.keyboard.press('Tab');
  const linked = page.getByRole('link', { name: /Add linked star/ });
  await expect(linked).toBeFocused();
  await expect(linked).toBeInViewport({ ratio: 1 });
  await linked.press('Enter');
  await expect(page.getByLabel('Star on my map', { exact: true })).toHaveValue('star-1');
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/easy-work');
  await star.click();
  await open.click();
  await page.getByRole('link', { name: 'Practice', exact: true }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Practice', exact: true })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Integrasjon', exact: true })).toBeVisible();
  await expect(page.locator('.answer')).toHaveCount(0); await page.getByRole('button', { name: 'Show answer', exact: true }).click(); await expect(page.locator('.answer .katex')).toBeVisible();
  await page.getByRole('button', { name: 'Complete and continue' }).click();
  await expect(page.locator('.exercise-card .eyebrow')).toContainText('Exercise 2 of 2');
  await expect(page.locator('.round-progress')).toContainText('1 / 2 · 50%');
  await page.reload();
  const resume = page.getByRole('link', { name: 'Continue practice' });
  await expect(resume).toBeVisible();
  await expect(page.locator('.exercise-card .eyebrow')).toContainText('Exercise 2 of 2');
  await page.getByRole('button', { name: 'Previous exercise' }).click();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await resume.click();
  await expect(page.locator('.answer')).toHaveCount(0);
  await expect(page.locator('.exercise-card .eyebrow')).toContainText('Exercise 2 of 2');
  await page.screenshot({ path: testInfo.outputPath('progress.png') });
  await page.getByRole('button', { name: 'Complete and continue' }).click(); await expect(page.getByText('You’ve completed every exercise in this round.')).toBeVisible();
  await expect(page.locator('.round-progress.complete')).toContainText('2 / 2 · 100%');
  await page.reload(); await expect(page.getByText('2 completions recorded')).toBeVisible(); await expect(page.getByRole('button', { name: 'Complete and continue' })).toBeDisabled();
  page.once('dialog', dialog => dialog.accept()); await page.getByRole('button', { name: 'Start new round' }).click(); await expect(page.getByRole('button', { name: 'Complete and continue' })).toBeEnabled();
  await expect(page.locator('.round-progress')).toContainText('0 / 2 · 0%');
  await page.getByRole('link', { name: '← Easy Work' }).click(); await page.getByLabel('Search this map').fill('fourier');
  await expect(page.locator('.search-results')).toContainText('1 match'); await expect(page.locator('.sky-star.matched')).toHaveAttribute('aria-label', 'Fourier-rekker');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('sky.png') });
});

test('import a star template, preserve exercise IDs and edit the original', async ({ page }) => {
  const state = await fixture(page); await page.goto('/easy-work/new');
  await page.getByText('Import a star').click();
  await page.getByLabel('Import star file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await expect(page.getByRole('alert')).toContainText('Invalid JSON');
  await page.getByLabel('Import star file').setInputFiles('public/templates/star-v1.json');
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Integrasjon – små repetisjoner');
  await page.getByRole('button', { name: 'Save star', exact: true }).click();
  await expect(page).toHaveURL('/easy-work/stars/star-new');
  expect(state.stars.at(-1)?.exercises.map(e => e.id)).toEqual(['potens-01', 'potens-02']);
  const edit = page.getByRole('link', { name: 'Edit', exact: true });
  await expect(edit).toBeVisible();
  await page.getByText('More', { exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeVisible();
  await edit.click();
  await page.getByLabel('Title', { exact: true }).fill('Min første stjerne'); await page.getByRole('button', { name: 'Save star', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Min første stjerne' })).toBeVisible();
  expect(state.stars.at(-1)?.exercises[0].id).toBe('potens-01');
});

test('star import measures the UTF-8 size of the exercise list', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new');
  await page.getByText('Import a star').click();
  const exercises = Array.from({ length: 8 }, (_, i) => ({ id: String(i), prompt: 'å'.repeat(9000), answer: '' }));
  const padding = 150_000 - Buffer.byteLength(JSON.stringify(exercises));
  const file = (extra: number) => {
    exercises[0].answer = 'x'.repeat(padding + extra);
    return { name: 'size.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      version: 1, title: 'Size check', theory: 'Theory', exercises,
    })) };
  };
  const input = page.getByLabel('Import star file');
  await input.setInputFiles(file(1));
  await expect(page.getByRole('alert')).toContainText('150 kB');
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('');
  await input.setInputFiles(file(0));
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Size check');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('anonymous readers see content and errors, but no editing controls', async ({ page }) => {
  await fixture(page, false); await page.goto('/easy-work/stars/star-1');
  await expect(page.getByRole('heading', { name: 'Integrasjon', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0); await expect(page.getByRole('button', { name: 'Complete and continue' })).toBeDisabled();
  await page.goto('/notes/new'); await expect(page.getByLabel('Title', { exact: true })).toHaveCount(0); await expect(page.getByText('to write and publish.', { exact: false })).toBeVisible();
  await page.route('**/api/stars/missing/', route => route.fulfill({ status: 404, json: {} }));
  await page.goto('/easy-work/stars/missing'); await expect(page.getByRole('alert')).toContainText('may have been deleted');
});

test('new star uses the Notes editor and can link from an existing draft', async ({ page }, testInfo) => {
  await fixture(page);
  await page.goto('/easy-work/new');
  await page.getByLabel('Title', { exact: true }).fill('Algebra');
  const theory = page.getByRole('textbox', { name: 'Theory' });
  await theory.fill('**Polynomial** $x^2$');
  await theory.press('Enter');
  await theory.pressSequentially('Second line');
  if (testInfo.project.name === 'desktop') {
    await page.getByRole('button', { name: 'Hide preview' }).click();
    await expect(page.locator('.editor-preview')).toBeHidden();
    await page.getByRole('button', { name: 'Show preview' }).click();
  }
  await editorPreview(page, 'Theory', testInfo.project.name === 'mobile');
  await expect(page.locator('.editor-preview p br')).toHaveCount(1);
  await expect(page.locator('.editor-preview .katex')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('new-star.png') });
  await page.getByRole('button', { name: '+ Link star' }).click();
  const choice = page.getByLabel('Star on my map', { exact: true });
  await choice.selectOption('star-2');
  await choice.selectOption('star-1');
  await page.getByLabel('New star relationship').selectOption('foundation_for');
  await page.getByRole('button', { name: 'Save star' }).click();
  await expect(page.locator('.star-neighbours')).toContainText('Foundation for Integrasjon');
  await expect(page.locator('.reading-content p br')).toHaveCount(1);
  await expect(page.locator('.reading-content .katex')).toBeVisible();
});

test('unlink a preselected star without losing the draft', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new?connect=star-1');
  await page.getByLabel('Title', { exact: true }).fill('Physics');
  await page.getByRole('button', { name: 'Unlink' }).click();
  const request = page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/api/stars/'));
  await page.getByRole('button', { name: 'Save star' }).click();
  expect((await request).postDataJSON()).toEqual({ title: 'Physics', theory: '', exercises: [] });
});

test('create a connected topic with just a title', async ({ page }, testInfo) => {
  await fixture(page);
  await page.goto('/easy-work/stars/star-1');
  const create = page.getByRole('link', { name: 'New connected star' });
  const connect = page.getByRole('button', { name: 'Connect', exact: true });
  await connect.press('Enter');
  await create.press('Enter');
  await expect(page.getByLabel('Star on my map', { exact: true })).toHaveValue('star-1');
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/easy-work/stars/star-1');
  await connect.click();
  await create.click();
  const titleInput = page.getByLabel('Title', { exact: true });
  await titleInput.fill('Matte');
  await titleInput.press('Tab');
  await expect(page.getByLabel('New star relationship')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Star on my map', { exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Unlink' })).toBeFocused();
  await expect(page.locator('.star-target span')).toHaveText('Integrasjon');
  await titleInput.fill('M'.repeat(120));
  const origin = page.locator('.star-origin');
  expect(await origin.evaluate(el => el.clientHeight <= 44 && el.scrollWidth <= el.clientWidth)).toBe(true);
  await titleInput.fill('Matte');
  await page.screenshot({ path: testInfo.outputPath('editor.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const title = page.getByLabel('Title', { exact: true });
  const bounds = await title.boundingBox();
  await expect(page.getByRole('textbox', { name: 'Theory' })).toBeVisible();
  expect(await title.boundingBox()).toEqual(bounds);
  await expect(page.getByRole('button', { name: 'Add exercise' })).toBeVisible();
  await page.getByRole('button', { name: 'Save star' }).click();
  await expect(page.getByRole('heading', { name: 'Matte' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Integrasjon' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Theory|Practice/ })).toHaveCount(0);
});

test('search connections, disconnect and reconnect on my map', async ({ page }, testInfo) => {
  await fixture(page);
  await page.goto('/easy-work/stars/star-1');
  const connect = page.getByRole('button', { name: 'Connect', exact: true });
  const nearby = page.getByRole('navigation', { name: 'Connected on my map' });
  await expect(nearby).toContainText('Fourier-rekker');
  await connect.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Connect' });
  const search = dialog.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.fill('missing');
  await expect(dialog).toContainText('No matching stars');
  await search.fill('four');
  await expect(dialog).toContainText('By Ada');
  await expect(page.locator('.exercise-card .markdown').first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('connect.png') });
  await dialog.getByRole('button', { name: 'Disconnect Fourier-rekker' }).click();
  await expect(dialog).toBeHidden();
  await expect(nearby).toHaveCount(0);
  await connect.click();
  await dialog.getByRole('button', { name: 'Connect Fourier-rekker', exact: true }).click();
  await expect(nearby).toContainText('Fourier-rekker');
  await page.reload();
  await expect(nearby).toContainText('Fourier-rekker');
});

test('directed connections read both ways and can return to neutral', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new?connect=star-1');
  await page.getByLabel('Title', { exact: true }).fill('Fourier');
  const relation = page.getByLabel('New star relationship');
  await expect(relation).toHaveValue('related');
  await relation.selectOption('builds_on');
  await page.getByRole('button', { name: 'Save star' }).click();
  const nearby = page.getByRole('navigation', { name: 'Connected on my map' });
  await expect(nearby).toContainText('Builds on Integrasjon');
  await nearby.getByRole('link', { name: 'Integrasjon' }).click();
  await expect(nearby).toContainText('Foundation for Fourier');
  await page.goto('/easy-work');
  await page.getByRole('button', { name: 'Integrasjon' }).click();
  await expect(page.locator('.constellations polyline')).toHaveAttribute('points', '150,182 375,221 600,260');
  await page.getByRole('link', { name: /Integrasjon.*Open star/ }).click();
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  const field = page.getByLabel('Integrasjon relationship to Fourier', { exact: true });
  await expect(field).toHaveValue('foundation_for');
  await field.selectOption('related');
  await page.getByRole('button', { name: 'Save Fourier', exact: true }).click();
  await page.reload();
  await expect(nearby).toContainText('Related to Fourier');
  await expect(nearby.getByRole('link', { name: 'Fourier', exact: true })).toHaveCount(1);
});

test('exercise rows keep save visible and validate hidden prompts', async ({ page }, testInfo) => {
  const state = await fixture(page);
  await page.goto('/easy-work/stars/star-1');
  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const question = page.getByRole('textbox', { name: 'Question' });
  await expect(question).toBeFocused();
  const save = page.getByRole('button', { name: 'Save star' });
  await expect(save).toBeInViewport({ ratio: 1 });
  const views = page.getByRole('group', { name: 'Exercise view' });
  const preview = views.getByRole('button', { name: 'Preview' });
  await expect(page.locator('textarea:visible')).toHaveCount(1);
  await preview.click();
  await save.click();
  await expect(question).toBeFocused();
  await page.getByRole('button', { name: '3. New exercise' }).click();
  await save.click();
  await expect(question).toBeFocused();
  await question.fill('Find\n$x^2$');
  await page.screenshot({ path: testInfo.outputPath('question.png') });
  await views.getByRole('button', { name: 'Answer' }).press('Enter');
  await expect(question).toBeHidden();
  await page.getByRole('textbox', { name: 'Answer (optional)' }).fill('**Result**\n$x^2$');
  await preview.click();
  await expect(page.locator('.exercise-fields .katex')).toHaveCount(2);
  await expect(page.locator('.exercise-preview p br')).toHaveCount(2);
  await expect(page.locator('.exercise-fields strong')).toHaveText('Result');
  await page.screenshot({ path: testInfo.outputPath('exercise-preview.png') });
  await expect(page.locator('.exercise-fields .field-label')).toHaveText(['Question', 'Answer']);
  await expect(page.getByRole('link', { name: 'Cancel' })).toBeInViewport({ ratio: 1 });
  await views.getByRole('button', { name: 'Question' }).click();
  await expect(question).toHaveValue('Find\n$x^2$');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await save.click();
  await expect(page.getByRole('heading', { name: 'Integrasjon' })).toBeVisible();
  expect(state.stars[0].exercises[2].prompt).toBe('Find\n$x^2$');
  expect(state.stars[0].exercises[2].answer).toBe('**Result**\n$x^2$');
});

test('a shared book star links to the catalogue and can be unlinked per topic', async ({ page }, testInfo) => {
  await fixture(page);
  const book = { id: 'book1', title: 'System Design', author: 'Ada', isbn: '' };
  const topics = new Set<string>();
  await page.route('**/api/books/?*', route => route.fulfill({ json: emptyPage([book]) }));
  await page.route('**/api/map/*/books/book1/', route => {
    const request = route.request();
    const id = new URL(request.url()).pathname.split('/')[3];
    if (request.method() === 'DELETE') topics.delete(id);
    else topics.add(id);
    return route.fulfill({ json: topics.size ? [{ ...book, x: 76, y: 25, topics: [...topics] }] : [] });
  });
  await page.goto('/easy-work');
  const star = page.getByRole('button', { name: 'Book: System Design' });
  for (const name of ['Integrasjon', 'Fourier-rekker']) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('button', { name: '+ Link book' }).click();
    await page.getByLabel('Find a book').fill('design');
    await page.getByRole('button', { name: /System Design · Ada/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(star).toHaveCount(1);
  }
  await page.getByLabel('Search this map').fill('design');
  await expect(star).toHaveClass(/matched/);
  await star.click();
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('book-star.png') });
  await expect(page.locator('.constellations line')).toHaveCount(2);
  await expect(page.getByRole('link', { name: /Open book/ })).toHaveAttribute('href', '/books/book1');
  await star.click();
  for (const name of ['Fourier-rekker', 'Integrasjon']) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('button', { name: 'Linked books (1)' }).click();
    await page.getByRole('button', { name: 'Unlink' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(star).toHaveCount(name === 'Integrasjon' ? 0 : 1);
  }
});

test('map zoom, dragging, overview and finding a star preserve positions', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work');
  const viewport = page.locator('.sky-viewport');
  const point = page.getByRole('button', { name: 'Fourier-rekker', exact: true });
  const zoom = page.getByRole('group', { name: 'Map zoom' });
  await expect(point).toBeVisible();
  const before = await point.getAttribute('style');
  await page.getByRole('button', { name: 'Zoom in' }).press('Enter');
  await expect(zoom).toContainText('125%');
  const bounds = (await viewport.boundingBox())!;
  const x = bounds.x + bounds.width * .65;
  const y = bounds.y + bounds.height * .65;
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -120);
  await expect(zoom).toContainText('156%');
  const start = await viewport.evaluate(el => el.scrollLeft);
  await page.mouse.down();
  await page.mouse.move(x - 35, y - 24, { steps: 5 });
  await page.mouse.up();
  expect(await viewport.evaluate(el => el.scrollLeft)).toBeGreaterThan(start + 20);
  const view = () => viewport.evaluate(el => [el.scrollLeft, el.scrollTop, el.clientHeight, el.getBoundingClientRect().top]);
  const panned = await view();
  const search = page.getByLabel('Search this map');
  for (const term of ['e', 'Fourier', 'Missing', '']) {
    await search.fill(term);
    await expect(zoom).toContainText('156%');
    expect(await view()).toEqual(panned);
  }
  await page.getByRole('button', { name: 'Overview' }).click();
  await expect(zoom).toContainText('100%');
  expect(await viewport.evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await page.getByLabel('Search this map').fill('Fourier');
  await expect(zoom).toContainText('100%');
  await expect(point).toHaveClass(/matched/);
  await expect(page.locator('.constellations line')).toHaveCount(0);
  await page.locator('.search-results summary').click();
  await page.getByRole('button', { name: 'Locate Fourier-rekker' }).click();
  await expect(page.locator('.star-popup')).toContainText('Fourier-rekker');
  await expect(zoom).toContainText('100%');
  expect(await point.getAttribute('style')).toEqual(before);
});

test('star draft survives reload in its own account and is cleared on save', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new');
  const title = page.getByLabel('Title', { exact: true });
  await title.fill('Private draft');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('textbox', { name: 'Question' }).fill('Compute $x^2$');
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    user: { id: 'other', displayName: 'Other', needsDisplayName: false }, csrfToken: 'other', providers: [],
  } }));
  await page.reload();
  await expect(title).toHaveValue('');
  await page.unroute('**/api/auth/session/');
  await page.reload();
  await expect(title).toHaveValue('Private draft');
  await expect(page.locator('.exercise-summary .katex')).toBeVisible();
  await expect(page.locator('.exercise-summary')).not.toContainText('$');
  await page.getByRole('button', { name: 'Save star' }).click();
  await expect(page).toHaveURL('/easy-work/stars/star-new');
  await page.goto('/easy-work/new');
  await expect(title).toHaveValue('');
});

test('slow star save locks input and failed save keeps the draft', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new');
  const title = page.getByLabel('Title', { exact: true });
  await title.fill('Keep this');
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/stars/', async route => {
    await wait;
    await route.fulfill({ status: 503, json: { detail: 'Try again' } });
  }, { times: 1 });
  await page.getByRole('button', { name: 'Save star' }).click();
  await expect(page.locator('.star-form')).toHaveAttribute('inert', '');
  await title.evaluate(el => el.focus());
  await expect(title).not.toBeFocused();
  release();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(title).toHaveValue('Keep this');
  await title.fill('Keep this too');
  await page.reload();
  await expect(title).toHaveValue('Keep this too');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/easy-work');
  await page.goto('/easy-work/new');
  await expect(title).toHaveValue('');
});

test('a late save cannot clear a newer star draft or navigate away', async ({ page }) => {
  await fixture(page);
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/stars/', async route => {
    await wait;
    await route.fulfill({ json: { ...example, title: 'First star' }, status: 201 });
  }, { times: 1 });
  await page.goto('/easy-work/new');
  const title = page.getByLabel('Title', { exact: true });
  await title.fill('First star');
  await Promise.all([
    page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/api/stars/')),
    page.getByRole('button', { name: 'Save star' }).click(),
  ]);
  await Promise.all([
    page.waitForEvent('dialog').then(dialog => dialog.accept()),
    page.getByRole('link', { name: 'Easy Work', exact: true }).click(),
  ]);
  await page.getByRole('link', { name: 'New star', exact: true }).click();
  await title.fill('Second star');
  const unexpected: string[] = [];
  page.on('dialog', async dialog => {
    if (dialog.type() === 'beforeunload') await dialog.accept();
    else { unexpected.push(dialog.message()); await dialog.dismiss(); }
  });
  const finished = page.waitForEvent('requestfinished', r => r.method() === 'POST' && r.url().endsWith('/api/stars/'));
  release();
  await finished;
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page).toHaveURL('/easy-work/new');
  expect(unexpected).toEqual([]);
  await page.reload();
  await expect(title).toHaveValue('Second star');
});

test('overlapping star buttons select the closest point without overriding keyboard focus', async ({ page }, info) => {
  await fixture(page);
  await page.route('**/api/map/', route => route.fulfill({ json: {
    owner: author, connections: [], entries: [
      { star: example, x: 40, y: 50 },
      { star: { ...example, id: 'star-2', title: 'Fourier-rekker' }, x: 46, y: 50 },
    ],
  } }));
  await page.goto('/easy-work');
  const first = page.getByRole('button', { name: 'Integrasjon', exact: true });
  const second = page.getByRole('button', { name: 'Fourier-rekker', exact: true });
  for (const star of [first, second]) {
    const box = (await star.boundingBox())!;
    const pointer = info.project.name === 'mobile' ? page.touchscreen : page.mouse;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    if ('tap' in pointer) await pointer.tap(x, y);
    else await pointer.click(x, y);
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.star-popup strong')).toHaveText((await star.getAttribute('aria-label'))!);
  }
  await first.press('Enter');
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: /Integrasjon.*Open star/ })).toBeFocused();
});

test('retrying practice progress never reveals the next answer', async ({ page }) => {
  await fixture(page);
  let attempts = 0;
  await page.route('**/api/stars/star-1/practice/', route => ++attempts === 1
    ? route.fulfill({ status: 503, json: { detail: 'Unavailable' } })
    : route.fulfill({ json: { completed: ['one'], repetitions: 1, last_practiced: now } }));
  await page.goto('/easy-work/stars/star-1');
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expect(page.locator('.answer')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.exercise-card .eyebrow')).toContainText('Exercise 2 of 2');
  await expect(page.locator('.answer')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show answer' })).toHaveAttribute('aria-expanded', 'false');
});

test('public author link, profile filters and profile pins', async ({ page }) => {
  const { notes } = await fixture(page);
  notes.push({ id: '11111111-1111-4111-8111-111111111111', title: 'Calculus', body: 'Integral', updated_at: now, tags: ['math'], owner: author, stars: [] });
  await page.route('**/api/profiles/?name=Ada', route => route.fulfill({ json: author }));
  await page.route('**/api/profiles/?name=Ada&overview=1', route => route.fulfill({ json: { ...author, overview: {
    bio: 'Math student', counts: { notes: 1, stars: 0, books: 0 },
    notes: [], stars: [], edges: [], activity: [], reading: [] },
  } }));
  await page.route('**/api/notes/11111111-1111-4111-8111-111111111111/pin/', route => {
    notes[0].pinned = route.request().postDataJSON().pinned;
    return route.fulfill({ json: { pinned: notes[0].pinned } });
  });
  await page.goto('/notes');
  const ownerRequest = page.waitForRequest(req => req.url().includes('/api/notes/?owner=author'));
  await page.locator('.note-author').click();
  await expect(page).toHaveURL('/Ada');
  await expect(page.getByText('Math student')).toBeVisible();
  await page.getByRole('navigation', { name: 'Public profile' }).getByText('Notes').click();
  await ownerRequest;
  await page.getByLabel('Sort by').selectOption('views');
  await page.getByLabel('Topics', { exact: true }).fill('math');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL('/notes/Ada?tag=math&sort=views');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (value: string) => { document.body.dataset.copied = value; } },
  }));
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', page.url());
  await page.getByRole('link', { name: 'Calculus' }).click();
  await page.getByRole('button', { name: 'Pin to profile' }).click();
  await expect(page.getByRole('button', { name: 'Unpin from profile' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to notes' }).click();
  await expect(page).toHaveURL('/notes/Ada?tag=math&sort=views');
  await expect(page.locator('.note-card')).toContainText('Pinned');
  await page.getByRole('navigation', { name: 'Public profile' }).getByText('Easy Work').click();
  await expect(page).toHaveURL('/easy-work/Ada');
  await expect(page.locator('.map-directory').getByRole('link', { name: 'Ada', exact: true })).toHaveAttribute('href', '/easy-work/Ada');
});

test('lists, map and hidden preview defer math until a visible preview', async ({ page }, info) => {
  await fixture(page);
  const mathLoaded = () => page.evaluate(() => Array.from(document.styleSheets).some(sheet =>
    Array.from(sheet.cssRules).some(rule => rule.cssText.includes('KaTeX_Main'))));
  await page.goto('/easy-work');
  await expect(page.locator('.sky-star')).toHaveCount(2);
  expect(await mathLoaded()).toBe(false);
  await page.getByRole('link', { name: 'Notes', exact: true }).click();
  await page.getByRole('link', { name: 'New note' }).click();
  const mobile = info.project.name === 'mobile';
  if (!mobile) await page.getByRole('button', { name: 'Hide preview' }).click();
  await page.getByLabel('Note text', { exact: true }).fill('$x^2$');
  await expect(page.locator('.editor-preview')).toBeHidden();
  expect(await mathLoaded()).toBe(false);
  if (mobile) await editorPreview(page, 'Note text', true);
  else await page.getByRole('button', { name: 'Show preview' }).click();
  await expect(page.locator('.editor-preview .katex')).toBeVisible();
  expect(await mathLoaded()).toBe(true);
});

test('late note save leaves the current page alone', async ({ page }) => {
  await fixture(page);
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/notes/', async route => {
    await wait;
    await route.fulfill({ json: { id: '11111111-1111-4111-8111-111111111111' }, status: 201 });
  }, { times: 1 });
  await page.goto('/notes/new');
  await page.getByLabel('Title', { exact: true }).fill('First note');
  await page.getByLabel('Note text', { exact: true }).fill('Text');
  await Promise.all([
    page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/api/notes/')),
    page.getByRole('button', { name: 'Publish note' }).click(),
  ]);
  await expect(page.locator('form.content-form')).toHaveAttribute('inert', '');
  await Promise.all([
    page.waitForEvent('dialog').then(dialog => dialog.accept()),
    page.getByRole('link', { name: 'Easy Work', exact: true }).click(),
  ]);
  await expect(page.locator('.sky-star')).toHaveCount(2);
  const done = page.waitForEvent('requestfinished', r => r.url().endsWith('/api/notes/'));
  release();
  await done;
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page).toHaveURL('/easy-work', { timeout: 1000 });
});

test('failed formatting download keeps the editor usable and source inert', async ({ page }, info) => {
  await fixture(page);
  await page.route('**/assets/MarkdownRenderer-*.js', route => route.abort());
  await page.goto('/notes/new');
  const input = page.getByLabel('Note text', { exact: true });
  const source = '<img src=x> $x^2$';
  await input.fill(source);
  const mobile = info.project.name === 'mobile';
  await editorPreview(page, 'Note text', mobile);
  await expect(page.locator('.editor-preview')).toContainText('Formatting unavailable');
  await expect(page.locator('.editor-preview')).toContainText(source);
  await expect(page.locator('.editor-preview img')).toHaveCount(0);
  if (mobile) await page.getByRole('button', { name: 'Write', exact: true }).click();
  await expect(input).toHaveValue(source);
  await input.fill('Still editing');
});
