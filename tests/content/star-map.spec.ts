import { test, expect } from '@playwright/test';
import { author, now, example, emptyPage, fixture } from './fixture';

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
  await page.getByRole('button', { name: 'Integrasjon' }).focus();
  const baseDot = page.getByRole('button', { name: 'Integrasjon' }).locator('.star-dot');
  await expect(baseDot).toHaveCSS('width', '8px');
  await expect(page.locator('.constellations polyline')).toHaveAttribute('points', '150,182 375,221 600,260');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  const field = page.getByLabel('Integrasjon relationship to Fourier', { exact: true });
  await expect(field).toHaveValue('foundation_for');
  await field.selectOption('related');
  await page.getByRole('button', { name: 'Save Fourier', exact: true }).click();
  await page.reload();
  await expect(nearby).toContainText('Related to Fourier');
  await expect(nearby.getByRole('link', { name: 'Fourier', exact: true })).toHaveCount(1);
  await page.goto('/easy-work');
  await expect(baseDot).toHaveCSS('width', '6px');
});

test('only direct dependants enlarge a foundation, up to a fixed diameter', async ({ page }) => {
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
  await expect(topic(0).locator('.star-dot')).toHaveCSS('width', '9px');
  await expect(topic(1).locator('.star-dot')).toHaveCSS('width', '12px');
  await expect(topic(2).locator('.star-dot')).toHaveCSS('width', '6px');
  await expect(page.locator('.book-star .star-dot')).toHaveCSS('width', '7px');
  for (const i of [1, 2]) {
    await expect(topic(i)).toHaveCSS('width', '44px');
    await expect(topic(i)).toHaveCSS('height', '44px');
  }
  await page.getByRole('button', { name: 'Zoom in' }).press('Enter');
  await page.getByLabel('Search this map').fill('Topic 0');
  await expect(topic(0)).toHaveClass(/matched/);
  await expect(topic(0).locator('.star-dot')).toHaveCSS('width', '9px');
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
