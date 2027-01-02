import { test, expect } from '@playwright/test';
import { author, now, fixture, editorPreview } from './fixture';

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

test('compact notes keep filters, page and navigation without refetching on layout change', async ({ page }, info) => {
  const { notes } = await fixture(page, false);
  const longTitle = 'The fundamental theorem of calculus and its applications to integration, differentiation and the analysis of functions on a closed interval';
  ['Fourier series', 'Integration by parts', 'Limits and continuity', 'Differential equations', longTitle].forEach((title, i) => {
    notes.push({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, title, owner: author, stars: [],
      updated_at: now, body: 'Calculus excerpt', tags: i === 0 ? ['math', 'analysis', 'z'.repeat(40)] : ['math'],
    });
  });
  const requests: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname === '/api/notes/') requests.push(url.search);
  });
  const query = '?q=calculus&tag=math&sort=views&page=2';
  await page.goto('/notes' + query);
  const list = page.getByRole('button', { name: 'List view' });
  const cards = page.getByRole('button', { name: 'Card view' });
  await expect(page.locator('.note-card')).toHaveCount(notes.length);
  await list.press('Enter');
  await expect(list).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL('/notes' + query + '&view=list');
  const rows = page.locator('.note-row');
  await expect(rows).toHaveCount(notes.length);
  await expect(rows.first()).not.toContainText('Calculus excerpt');
  await expect(rows.first().getByRole('link', { name: 'Ada' })).toHaveAttribute('href', '/Ada');
  await expect(rows.first().locator('time')).toHaveAttribute('datetime', now);
  await expect(rows.first()).toContainText('0 views');
  await expect(rows.last().getByRole('link', { name: longTitle })).toBeVisible();
  expect((await rows.last().locator('h2').boundingBox())!.height).toBeLessThanOrEqual(46);
  await page.screenshot({ path: info.outputPath('compact.png') });
  await rows.first().getByRole('button', { name: 'Show 1 more topics' }).click();
  await expect(rows.first().getByText('z'.repeat(40))).toBeVisible();
  expect(await page.locator('.workspace').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(requests).toEqual([query]);
  await rows.first().getByRole('link', { name: 'Fourier series' }).press('Enter');
  await page.getByRole('link', { name: 'Back to notes' }).click();
  await expect(rows.first()).toContainText('1 view');
  await rows.first().getByRole('button', { name: 'analysis' }).click();
  await expect(rows).toHaveCount(1);
  expect(requests.at(-1)).toBe('?q=calculus&tag=analysis&sort=views');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(rows).toHaveCount(notes.length);
  await expect(page).toHaveURL('/notes?view=list');
  await cards.click();
  await expect(page.locator('.note-card')).toHaveCount(notes.length);
  await expect(page).toHaveURL('/notes');
});

test('compact notes request a new page only when the reader navigates', async ({ page }) => {
  await fixture(page, false);
  const pages: string[] = [];
  await page.route('**/api/notes/**', route => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.has('view')).toBe(false);
    const number = params.get('page') ?? '1';
    pages.push(number);
    const last = number === '2';
    return route.fulfill({ json: {
      count: 21, previous: last ? '/notes' : null, next: last ? null : '/notes?page=2',
      results: Array.from({ length: last ? 1 : 20 }, (_, i) => ({
        id: String(i), title: 'Note ' + (last ? 21 : i + 1), owner: author, tags: [], updated_at: now, view_count: 0,
      })),
    } });
  });
  await page.goto('/notes?view=list');
  await expect(page.locator('.note-row')).toHaveCount(20);
  const next = page.getByRole('button', { name: 'Next page' });
  await next.scrollIntoViewIfNeeded();
  expect(pages).toEqual(['1']);
  await next.click();
  await expect(page.locator('.note-row')).toHaveCount(1);
  await expect(page.locator('.note-row')).toContainText('Note 21');
  await page.getByRole('button', { name: 'Card view' }).click();
  await expect(page.locator('.note-card')).toContainText('Note 21');
  await expect(page).toHaveURL('/notes?page=2');
  expect(pages).toEqual(['1', '2']);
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
  await page.getByRole('button', { name: 'List view' }).click();
  await expect(page.locator('.note-row')).toContainText('Pinned');
  await page.getByRole('link', { name: 'Calculus' }).click();
  await page.getByRole('link', { name: 'Back to notes' }).click();
  await expect(page).toHaveURL('/notes/Ada?tag=math&sort=views&view=list');
  await page.getByRole('navigation', { name: 'Public profile' }).getByText('Easy Work').click();
  await expect(page).toHaveURL('/easy-work/Ada');
  await page.locator('.map-directory').scrollIntoViewIfNeeded();
  await expect(page.locator('.map-directory').getByRole('link', { name: 'Ada', exact: true })).toHaveAttribute('href', '/easy-work/Ada');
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
