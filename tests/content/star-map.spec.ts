import { test, expect } from '@playwright/test';
import { author, now, example, emptyPage, fixture } from './fixture';

test('only topics and linked books light up the sky', async ({ page }, info) => {
  await fixture(page);
  const entries = [{ star: example, x: 35, y: 50 }];
  const books = [{ id: 'atlas', title: 'Atlas', x: 65, y: 50, topics: [example.id] }];
  let empty = true;
  await page.route('**/api/map/', route => route.fulfill({ json: {
    owner: author, connections: [], entries: empty ? [] : entries, books: empty ? [] : books,
  } }));
  await page.goto('/easy-work');
  const sky = page.locator('.star-sky');
  await expect(sky.getByText('No stars on this map yet')).toBeVisible();
  await expect(sky.locator('.star-dot')).toHaveCount(0);
  await expect(sky).not.toContainText('✧');
  await page.screenshot({ path: info.outputPath('empty-sky.png') });

  empty = false;
  await page.reload();
  await expect(sky.locator('.star-dot')).toHaveCount(2);
  for (const name of [example.title, 'Book: Atlas']) {
    const point = sky.getByRole('button', { name, exact: true });
    await expect(point.locator('.star-dot')).toHaveCSS('border-radius', '50%');
    await expect(point).toHaveCSS('width', '44px');
    await expect(point).toHaveCSS('height', '44px');
  }
});

test('map selection, search and per-user exercise rounds', async ({ page }, testInfo) => {
  await fixture(page); await page.goto('/easy-work');
  const star = page.getByRole('button', { name: 'Integrasjon', exact: true });
  await expect(page.locator('.constellations line')).toHaveCount(0);
  await star.focus(); await expect(page.locator('.constellations line')).toHaveCount(1);
  await page.keyboard.press('Tab');
  const linked = page.getByRole('link', { name: /Add linked star/ });
  await expect(linked).toBeFocused();
  await expect(linked).toBeInViewport({ ratio: 1 });
  await linked.press('Enter');
  await expect(page.getByLabel('Star on my map', { exact: true })).toHaveValue('star-1');
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/easy-work');
  await star.click();
  await expect(page).toHaveURL('/easy-work/stars/star-1');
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
  await expect(dialog.getByRole('listitem')).toHaveCount(0);
  await expect(dialog).not.toContainText('No matching stars');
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
  await search.fill('four');
  await dialog.getByRole('button', { name: 'Connect Fourier-rekker', exact: true }).click();
  await expect(nearby).toContainText('Fourier-rekker');
  await page.reload();
  await expect(nearby).toContainText('Fourier-rekker');
});

test('Connect keeps suggestions hidden until search and separates existing links', async ({ page }) => {
  await fixture(page);
  const entries = ['star-1', 'a', 'b', 'c', 'd', 'e'].map((id, i) => ({
    star: { id, title: i ? 'Topic ' + i : 'Integrasjon', owner: author }, x: i * 10, y: 30,
  }));
  const connections = entries.slice(1, 3).map(({ star }) => ({
    id: star.id, source: 'star-1', target: star.id, relation: 'related',
  }));
  await page.route('**/api/map/?*', route => route.fulfill({ json: { owner: author, entries, connections } }));
  await page.goto('/easy-work/stars/star-1');
  const dialog = page.getByRole('dialog');
  const rows = dialog.getByRole('listitem');
  const search = dialog.getByRole('searchbox');
  await page.getByRole('button', { name: 'View all (2)' }).press('Enter');
  await expect(rows).toHaveCount(2);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Connect', exact: true }).press('Enter');
  await expect(search).toBeFocused();
  await expect(rows).toHaveCount(0);
  await search.fill('topic');
  await expect(rows).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Show more (2)' }).press('Enter');
  await expect(rows).toHaveCount(5);
  await search.fill('  ');
  await expect(rows).toHaveCount(0);
  await search.fill('TOP');
  await expect(rows).toHaveCount(3);
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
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
  await page.getByRole('button', { name: 'Integrasjon' }).focus();
  const baseDot = page.getByRole('button', { name: 'Integrasjon' }).locator('.star-dot');
  await expect(baseDot).toHaveCSS('width', '4.5px');
  await expect(page.locator('.constellations polyline')).toHaveAttribute('points', '150,182 375,221 600,260');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await page.getByRole('dialog').getByRole('searchbox').fill('Fourier');
  const field = page.getByLabel('Integrasjon relationship to Fourier', { exact: true });
  await expect(field).toHaveValue('foundation_for');
  await field.selectOption('related');
  await page.getByRole('button', { name: 'Save Fourier', exact: true }).click();
  await page.reload();
  await expect(nearby).toContainText('Related to Fourier');
  await expect(nearby.getByRole('link', { name: 'Fourier', exact: true })).toHaveCount(1);
  await page.goto('/easy-work');
  await expect(baseDot).toHaveCSS('width', '4px');
});

test('direct dependants enlarge a foundation, up to a fixed diameter', async ({ page }) => {
  await fixture(page);
  const entries = Array.from({ length: 9 }, (_, i) => ({
    star: { id: String(i), title: 'Topic ' + i }, light: i === 2 ? 1 : 0,
    x: 20 + (i % 3) * 30, y: 20 + Math.floor(i / 3) * 30,
  }));
  const connections = [
    { source: '0', target: '1', relation: 'foundation_for' },
    { source: '2', target: '0', relation: 'builds_on' },
    { source: '0', target: '3', relation: 'related' },
    ...entries.slice(3).map(({ star }) => ({ source: star.id, target: '1', relation: 'builds_on' })),
  ].map((edge, id) => ({ ...edge, id }));
  const books = [{ id: 'book', title: 'Atlas', x: 35, y: 35, topics: ['0', '2'] }];
  await page.route('**/api/map/', route => route.fulfill({ json: { owner: author, entries, connections, books } }));
  await page.goto('/easy-work');
  const topic = (i: number) => page.getByRole('button', { name: 'Topic ' + i, exact: true });
  await expect(topic(0).locator('.star-dot')).toHaveCSS('width', '6px');
  await expect(topic(1).locator('.star-dot')).toHaveCSS('width', '8px');
  await expect(topic(2).locator('.star-dot')).toHaveCSS('width', '3px');
  await expect(page.locator('.book-star .star-dot')).toHaveCSS('width', '4px');
  for (const i of [1, 2]) {
    await expect(topic(i)).toHaveCSS('width', '44px');
    await expect(topic(i)).toHaveCSS('height', '44px');
  }
  await page.getByRole('switch', { name: 'Show names' }).press('Space');
  await page.getByLabel('Search this map').fill('Topic 0');
  await expect(topic(0)).toHaveClass(/matched/);
  await expect(topic(0).locator('.star-dot')).toHaveCSS('width', '6px');
});

test('neutral hub grows and crowded topics and books spread consistently', async ({ page }) => {
  await fixture(page);
  const entries = [[40, 55], [47, 62], [49, 52], [32, 56]].map(([x, y], i) => ({
    star: { id: String(i), title: 'Topic ' + i }, x, y,
  }));
  const connections = entries.slice(1).map(({ star }) => ({
    id: star.id, source: star.id, target: '0', relation: 'related',
  }));
  const books = [{ id: 'book', title: 'Atlas', x: 33, y: 48, topics: ['0'] }];
  await page.route('**/api/map/', route => route.fulfill({ json: { owner: author, entries, connections, books } }));
  await page.goto('/easy-work');
  await page.getByRole('switch', { name: 'Show names' }).click();
  const labels = page.locator('.map-names span');
  await expect(labels).toHaveCount(5);
  await expect(page.locator('.map-names .book-name')).toHaveText('Atlas');
  await expect(labels.last()).toBeVisible();
  const boxes = await labels.evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()));
  for (const [i, box] of boxes.entries()) {
    for (const other of boxes.slice(i + 1)) {
      expect(box.right <= other.left || box.left >= other.right ||
        box.bottom <= other.top || box.top >= other.bottom).toBe(true);
    }
  }
  await page.screenshot({ path: test.info().outputPath('names.png') });
  const hub = page.getByRole('button', { name: 'Topic 0' });
  await expect(hub.locator('.star-dot')).toHaveCSS('width', '5px');
  await expect(page.getByRole('button', { name: 'Topic 1' }).locator('.star-dot')).toHaveCSS('width', '3px');
  const positions = () => page.locator('.sky-star').evaluateAll(nodes => nodes.map(el => {
    const { left, top } = (el as HTMLElement).style;
    return { x: parseFloat(left), y: parseFloat(top) };
  }));
  const points = await positions();
  const distance = (a: typeof points[number], b: typeof points[number]) =>
    Math.hypot((a.x - b.x) * 10, (a.y - b.y) * 6.5);
  const original = [...entries, ...books];
  for (const [i, point] of points.entries()) {
    expect(distance(point, original[i])).toBeLessThanOrEqual(42.01);
  }
  expect(distance(points[0], points[1])).toBeGreaterThan(distance(original[0], original[1]));
  expect(distance(points[3], points[4])).toBeGreaterThan(distance(original[3], original[4]));
  await page.reload();
  await expect(hub).toBeVisible();
  expect(await positions()).toEqual(points);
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
    await page.getByRole('button', { name, exact: true }).focus();
    await page.getByRole('button', { name: '+ Link book' }).click();
    await page.getByLabel('Find a book').fill('design');
    await page.getByRole('button', { name: /System Design · Ada/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(star).toHaveCount(1);
  }
  await page.getByLabel('Search this map').fill('design');
  await expect(star).toHaveClass(/matched/);
  await star.focus();
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('book-star.png') });
  await expect(page.locator('.constellations line')).toHaveCount(2);
  await expect(star).toHaveAttribute('data-path', '/books/book1');
  for (const name of ['Fourier-rekker', 'Integrasjon']) {
    await page.getByRole('button', { name, exact: true }).focus();
    await page.getByRole('button', { name: 'Linked books (1)' }).click();
    await page.getByRole('button', { name: 'Unlink' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(star).toHaveCount(name === 'Integrasjon' ? 0 : 1);
  }
});

test('names and search preserve the full map and wheel scrolls the page', async ({ page }, info) => {
  await fixture(page);
  await page.goto('/easy-work');
  const toggle = page.getByRole('switch', { name: 'Show names' });
  const names = page.locator('.map-names span');
  const point = page.getByRole('button', { name: 'Fourier-rekker', exact: true });
  const sky = page.locator('.star-sky');
  await expect(point).toBeVisible();
  const before = await point.boundingBox();
  await expect(page.getByRole('button', { name: /Zoom|Overview/ })).toHaveCount(0);
  await expect(toggle).not.toBeChecked();
  await expect(names).toHaveCount(0);
  await toggle.press('Space');
  await expect(toggle).toBeChecked();
  await expect(names).toHaveText(['Integrasjon', 'Fourier-rekker']);
  await expect(names.first()).toBeInViewport({ ratio: 1 });
  expect(await names.first().evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  const search = page.getByLabel('Search this map');
  await search.fill('Fourier');
  await expect(point).toHaveClass(/matched/);
  await expect(page.locator('.constellations line')).toHaveCount(0);
  await page.locator('.search-results summary').click();
  await page.getByRole('button', { name: 'Locate Fourier-rekker' }).click();
  await expect(page.locator('.star-popup')).toContainText('Fourier-rekker');
  await expect(toggle).toBeChecked();
  expect(await point.boundingBox()).toEqual(before);
  if (info.project.name === 'mobile') await toggle.tap();
  else await toggle.click();
  await expect(names).toHaveCount(0);
  const bounds = (await sky.boundingBox())!;
  await page.mouse.move(bounds.x + 60, bounds.y + 80);
  await page.mouse.wheel(0, 240);
  await expect.poll(() => page.locator('main').evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  expect((await sky.boundingBox())!.width).toBe(bounds.width);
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
    await expect(page).toHaveURL(star === first ? '/easy-work/stars/star-1' : '/easy-work/stars/star-2');
    await page.goBack();
  }
  await first.press('Enter');
  await expect(page).toHaveURL('/easy-work/stars/star-1');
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
