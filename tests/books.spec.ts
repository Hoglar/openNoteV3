import { expect, test } from '@playwright/test';

const owner = { id: 'ada', displayName: 'Ada', needsDisplayName: false };
const book = { id: '22222222-2222-4222-8222-222222222222', title: 'Dune', author: 'Frank Herbert', isbn: '', pages: 300 };
const row = { owner, book, review: '', rating: 5, status: 'reading', readings: [{ id: 1, page: 150, started: '2026-01-01' }] };
const list = (results: unknown[]) => ({ results, count: results.length, previous: null, next: null });

test('guest can discover a public shelf and read progress', async ({ page }, info) => {
  await page.route('**/api/**', route => {
    const { pathname, searchParams } = new URL(route.request().url());
    const ok = (json: unknown) => route.fulfill({ json });
    if (pathname === '/api/auth/session/') return ok({ user: null, csrfToken: 'csrf', providers: [] });
    if (pathname === '/api/profiles/') return ok(owner);
    if (pathname === '/api/books/readers/') return ok(list([owner]));
    if (pathname === '/api/books/library/') {
      expect(searchParams.get('owner')).toBe(owner.id);
      const rows = [row, ...['The Left Hand of Darkness', 'Hunger', 'Sult', 'A'.repeat(180)].map((title, i) =>
        ({ ...row, status: 'finished', book: { ...book, title, id: String(i + 2) } }))];
      return ok({ owner, ...list(rows.filter(r => !searchParams.get('status') || r.status === searchParams.get('status'))) });
    }
    if (pathname === `/api/books/${book.id}/`) return ok({ ...book, mine: null, reading: 1, finished: 0, ratings: 1, average: 5, notes: 0 });
    return ok(list(pathname.endsWith('/community/') ? [row] : []));
  });
  await page.goto('/books/readers');
  await page.getByRole('link', { name: /Ada/ }).click();
  await expect(page).toHaveURL('/books/Ada');
  await expect(page.locator('.book-card')).toHaveCount(5);
  await expect(page.getByText('Page 150 of 300 · 50%')).toBeVisible();
  expect(await page.locator('.books').evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await page.screenshot({ path: info.outputPath('books.png') });
  await page.getByRole('button', { name: 'Reading', exact: true }).click();
  await expect(page.locator('.book-card')).toHaveCount(1);
  await page.getByRole('link', { name: 'Dune' }).click();
  await expect(page.locator('.book-review')).toContainText('50%');
  await expect(page.getByRole('button', { name: 'Finish book' })).toHaveCount(0);
});

test('manual fallback after lookup failure and linking a book to Notes', async ({ page }) => {
  await page.route('**/api/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const ok = (json: unknown) => route.fulfill({ json });
    if (path === '/api/auth/session/') return ok({ user: owner, csrfToken: 'csrf', providers: [] });
    if (path === '/api/books/lookup/') return route.fulfill({ status: 400, json: ['Lookup unavailable'] });
    if (path === '/api/books/' && request.method() === 'POST') {
      expect(request.postDataJSON()).toMatchObject({ title: book.title, author: book.author, pages: null, isbn: '' });
      return ok(row);
    }
    if (path === `/api/books/${book.id}/`) return ok({ ...book, mine: row, reading: 1, finished: 0, ratings: 1, average: 5, notes: 0 });
    return ok(list([]));
  });
  await page.goto('/books/add');
  await page.getByPlaceholder('Title, author or ISBN').fill('Dune');
  await page.getByRole('button', { name: 'Open Library' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Add manually' }).click();
  await page.getByLabel('Title', { exact: true }).fill(book.title);
  await page.getByLabel('Author', { exact: true }).fill(book.author);
  await page.getByRole('button', { name: 'Add to my library' }).click();
  await page.getByRole('link', { name: '+ Note', exact: true }).click();
  await expect(page.getByText('Book · Dune · Frank Herbert')).toBeVisible();
  await page.getByRole('button', { name: 'Unlink book' }).click();
  await expect(page.getByText('Book · Dune · Frank Herbert')).toHaveCount(0);
});

test('Open Library page suggestion can be corrected before saving', async ({ page }) => {
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/session/') return route.fulfill({ json: { user: owner, csrfToken: 'csrf', providers: [] } });
    return route.fulfill({ json: path === '/api/books/lookup/' ? [book] : list([]) });
  });
  await page.goto('/books/add');
  await page.getByPlaceholder('Title, author or ISBN').fill('Dune');
  await page.getByRole('button', { name: 'Open Library' }).click();
  await page.getByRole('button', { name: /Dune/ }).click();
  const pages = page.getByLabel('Pages (optional)');
  await expect(pages).toHaveValue('300');
  await expect(page.getByText(/Suggested page count/)).toBeVisible();
  await pages.fill('315');
  await expect(pages).toHaveValue('315');
});
