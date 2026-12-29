import { test, expect } from '@playwright/test';

const author = { id: 'ada', displayName: 'Ada' };
const book = { id: '22222222-2222-4222-8222-222222222222', title: 'Dune', author: 'Frank Herbert' };
const notes = ['Fourier series', 'Linear algebra', 'Graph theory'].map((title, i) => ({
  title, id: '00000000-0000-4000-8000-00000000000' + i, pinned: true, owner: author,
  excerpt: 'A short introduction with definitions and some worked examples.', tags: [], updated_at: '2026-12-28',
}));
const stars = ['Integration', 'Calculus', 'Differentiation', 'Functions'].map((title, i) => ({
  title, id: String(i), x: 10 + i*24, y: [45, 70, 25, 60][i],
}));

test('portfolio, bio, old aliases and full named apps', async ({ page }, info) => {
  let bio = 'Interested in mathematics, physics and programming.';
  await page.route('**/api/**', route => {
    const request = route.request();
    const url = new URL(request.url());
    const ok = (json: unknown) => route.fulfill({ json });
    switch (url.pathname) {
      case '/api/auth/session/': return ok({ user: author, providers: [], csrfToken: 'csrf' });
      case '/api/profiles/':
        if (!url.searchParams.has('overview')) return ok(author);
        return ok({ ...author, overview: { bio, notes, stars, edges: [['0','1'],['1','2'],['2','3']],
        counts: { notes: 10, stars: 4, books: 8 }, reading: [book],
        activity: notes.map(note => ({ kind: 'note', id: note.id, title: note.title, updated: note.updated_at })) } });
      case '/api/auth/bio/':
        expect(request.method()).toBe('PATCH');
        bio = request.postDataJSON().bio;
        return ok({ bio });
      case '/api/books/library/':
        expect(url.searchParams.get('owner')).toBe('ada');
        return ok({ owner: author, count: 1, results: [{ book, status: 'want', readings: [] }] });
      case '/api/notes/': return ok({ count: 0, results: [] });
      case '/api/stars/0/':
        return ok({ ...stars[0], owner: author, exercises: [], theory: '', updated_at: '2026-12-28' });
      case '/api/map/':
        expect(url.searchParams.get('owner')).toBe('ada');
        return ok({ owner: author, connections: [], entries: stars.map(star => ({ x: star.x, y: star.y, star: { ...star, owner: author, exercise_count: 0 } })) });
      default: return ok({ count: 0, results: [] });
    }
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'My profile' }).click();
  await expect(page).toHaveURL('/Ada');
  await expect(page.getByRole('link', { name: 'Account settings' })).toBeVisible();
  await expect(page.getByText(bio)).toBeVisible();
  const requests = await page.evaluate(() => performance.getEntriesByType('resource').map(entry => entry.name));
  expect(requests.filter(url => url.includes('/api/profiles/'))).toHaveLength(1);
  expect(requests.some(url => /\/MarkdownRenderer-[^/]+\.js/.test(url))).toBe(false);
  await expect(page.getByRole('heading', { name: 'Featured notes' })).toBeVisible();
  await expect(page.locator('.profile-notes a')).toHaveCount(3);
  await expect(page.locator('.profile-field a')).toHaveCount(4);
  await expect(page.locator('.profile-event')).toHaveCount(3);
  await expect(page.locator('.profile-reading a')).toHaveAttribute('href', '/books/' + book.id);
  expect(await page.getByRole('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('portfolio.png') });
  await page.getByRole('button', { name: 'Edit bio' }).click();
  await page.getByLabel(/Public bio/).fill('Updated bio');
  await page.getByRole('button', { name: 'Save bio' }).click();
  await expect(page.getByText('Updated bio')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Updated bio')).toBeVisible();
  await page.getByRole('link', { name: 'Integration', exact: true }).press('Enter');
  await expect(page).toHaveURL('/easy-work/stars/0');
  await expect(page.getByRole('heading', { name: 'Integration', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect', exact: true })).toBeVisible();
  await page.goto('/Ada/books');
  await expect(page).toHaveURL('/books/Ada');
  await expect(page.locator('.book-card')).toContainText('Dune');
  await page.goto('/Ada/easy-work');
  await expect(page).toHaveURL('/easy-work/Ada');
  await page.getByRole('button', { name: 'Integration', exact: true }).click();
  await expect(page).toHaveURL('/easy-work/stars/0');
  await page.goto('/Ada/notes?tag=physics');
  await expect(page).toHaveURL('/notes/Ada?tag=physics');
  await page.goto('/Ada?sort=views');
  await expect(page).toHaveURL('/notes/Ada?sort=views');
});

test('reserved editor paths, special usernames and old shared links', async ({ page }) => {
  const reserved = { displayName: 'new', id: '33333333-3333-4333-8333-333333333333' };
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    const ok = (json: unknown) => route.fulfill({ json });
    if (url.pathname === '/api/auth/session/') return ok({ user: null, providers: [], csrfToken: 'csrf' });
    if (url.pathname === '/api/profiles/') return ok(reserved);
    if (url.pathname === '/api/notes/') expect(url.searchParams.get('owner')).toBe(reserved.id);
    return ok({ count: 0, results: [] });
  });
  await page.goto('/new/notes');
  await expect(page).toHaveURL('/notes/u/' + reserved.id);
  await expect(page.getByRole('heading', { name: 'new’s notes' })).toBeVisible();
  await page.goto('/notes/new');
  await expect(page.getByRole('heading', { name: 'New note' })).toBeVisible();
});

test('visitors never see another profile’s account settings', async ({ page }) => {
  await page.route('**/api/traffic/**', route => route.fulfill({ status: 204 }));
  await page.route('**/api/profiles/**', route => route.fulfill({ json: {
    ...author, overview: { bio: '', notes: [], stars: [], edges: [], reading: [], activity: [],
      counts: { notes: 0, stars: 0, books: 0 } },
  } }));
  for (const user of [null, { id: 'other', displayName: 'Linus', needsDisplayName: false }]) {
    await page.route('**/api/auth/session/', route => route.fulfill({ json: { user, providers: [], csrfToken: 'csrf' } }));
    await page.goto('/Ada');
    await expect(page.getByText('No public notes yet.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Account settings' })).toHaveCount(0);
    if (user) await expect(page.getByRole('link', { name: 'My profile' })).toHaveAttribute('href', '/Linus');
  }
});

test('nearby profile stars open their own topic or book', async ({ page }, info) => {
  const point = { id: 'book-' + book.id, bookId: book.id, title: book.title, x: 50, y: 59 };
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/session/') return route.fulfill({ json: { user: null, providers: [], csrfToken: 'csrf' } });
    if (path === '/api/profiles/') return route.fulfill({ json: { ...author, overview: {
      bio: '', notes: [], reading: [], activity: [], counts: { notes: 0, stars: 1, books: 0 },
      stars: [{ ...stars[0], x: 50, y: 50 }, point], edges: [['0', point.id]],
    } } });
    return route.fulfill({ json: { count: 0, results: [] } });
  });
  await page.goto('/Ada');
  const link = page.getByRole('link', { name: 'Book: Dune' });
  await expect(link).toHaveAttribute('href', '/books/' + book.id);
  await expect(page.locator('.profile-field line')).toHaveCount(1);
  await link.focus();
  await expect(page.locator('.profile-sky-link')).toContainText('Dune');
  await page.screenshot({ path: info.outputPath('profile-book.png') });
  for (const [name, target] of [['Integration', '/easy-work/stars/0'], ['Book: Dune', '/books/' + book.id]]) {
    const box = (await page.getByRole('link', { name, exact: true }).boundingBox())!;
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    if (info.project.name === 'mobile') await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expect(page).toHaveURL(target);
    await page.goBack();
  }
});
