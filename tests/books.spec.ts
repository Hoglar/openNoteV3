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

test('covers use ISBN or matched ID, with local fallback on missing images', async ({ page }) => {
  const edition = { ...book, id: '33333333-3333-4333-8333-333333333333', isbn: '9780441172719' };
  const missing = { ...book, id: 'missing', title: 'Missing cover', isbn: '9780385472579' };
  const requests: string[] = [];
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    const ok = (json: unknown) => route.fulfill({ json });
    if (path === '/api/auth/session/') return ok({ user: owner, csrfToken: 'csrf', providers: [] });
    if (path === '/api/books/library/') return ok({ owner, ...list([row, { ...row, book: edition }, { ...row, book: missing }]) });
    if (path.endsWith('/cover/')) {
      requests.push(path);
      return ok({ coverId: 11481354 });
    }
    if (path === '/api/books/' + edition.id + '/') return ok({ ...edition, mine: null, reading: 1, finished: 0, ratings: 0, notes: 0 });
    return ok(list([]));
  });
  await page.route('https://covers.openlibrary.org/**', route => {
    expect(route.request().headers().referer).toBeUndefined();
    const headers = { 'Access-Control-Allow-Origin': '*' };
    if (route.request().url().includes(missing.isbn)) return route.fulfill({ status: 404, headers });
    return route.fulfill({ contentType: 'image/svg+xml', headers,
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150"><rect width="100" height="150" fill="blue"/></svg>' });
  });
  await page.goto('/books');
  const covers = page.locator('.book-card .book-cover');
  await expect(covers.locator('img.loaded')).toHaveCount(2);
  await expect(covers.nth(0).locator('img')).toHaveAttribute('src', 'https://covers.openlibrary.org/b/id/11481354-M.jpg?default=false');
  await expect(covers.nth(1).locator('img')).toHaveAttribute('src', 'https://covers.openlibrary.org/b/isbn/9780441172719-M.jpg?default=false');
  await expect(covers.nth(2).locator('img')).toHaveCount(0);
  await expect(covers.nth(2).locator('strong')).toHaveText(missing.title);
  expect(requests).toEqual([`/api/books/${book.id}/cover/`]);
  await covers.nth(1).click();
  await expect(page.locator('.book-profile img.loaded')).toBeVisible();
});

test('choose an edition, return to results and save its ISBN and page count', async ({ page }, info) => {
  const edition = { title: 'Dune', year: '1990', publisher: 'Ace', languages: ['eng'], cover_id: 1234,
    coverToken: 'signed', isbn: '9780441172719', pages: 896 };
  const hit = { ...book, work: 'OL893414W', cover_id: 456, pages: 605 };
  const pages: number[] = [];
  const images: string[] = [];
  await page.route('https://covers.openlibrary.org/**', route => {
    images.push(new URL(route.request().url()).pathname);
    return route.fulfill({ status: 404 });
  });
  await page.route('**/api/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const ok = (json: unknown) => route.fulfill({ json });
    if (path === '/api/auth/session/') return ok({ user: owner, csrfToken: 'csrf', providers: [] });
    if (path === '/api/books/lookup/') return ok([hit]);
    if (path === '/api/books/editions/') {
      const body = request.postDataJSON();
      expect(body.work).toBe(hit.work);
      pages.push(body.page);
      return ok({ more: body.page === 1, results: body.page === 1 ?
        [{ ...edition, isbn: '', year: '1965', cover_id: null, coverToken: null, pages: null }] : [edition] });
    }
    if (path === '/api/books/' && request.method() === 'POST') {
      expect(request.postDataJSON()).toEqual({ title: 'Dune', author: 'Frank Herbert', pages: 896,
        isbn: edition.isbn, status: 'reading', coverToken: 'signed' });
      return ok(row);
    }
    if (path === '/api/books/' + book.id + '/') return ok({ ...book, ...edition, mine: null, reading: 1, finished: 0, ratings: 0, notes: 0 });
    return ok(list([]));
  });
  await page.goto('/books/add');
  await page.getByPlaceholder('Title, author or ISBN').fill('Dune');
  await page.getByRole('button', { name: 'Open Library' }).click();
  await expect.poll(() => images).toContain('/b/id/456-S.jpg');
  await page.getByRole('button', { name: /Choose edition/ }).click();
  await page.getByRole('button', { name: /1965/ }).click();
  await expect(page.getByLabel('ISBN (optional)')).toHaveValue('');
  await expect(page.getByLabel('Pages (optional)')).toHaveValue('');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const choice = page.getByRole('button', { name: /1990.*English.*Ace/ });
  await expect(choice).toBeVisible();
  await expect.poll(() => images).toContain('/b/id/1234-S.jpg');
  expect(await page.locator('.books').evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await page.screenshot({ path: info.outputPath('edition.png') });
  await choice.click();
  await expect(page.getByLabel('ISBN (optional)')).toHaveValue(edition.isbn);
  await expect(page.getByLabel('Pages (optional)')).toHaveValue('896');
  await expect(page.getByLabel('Author', { exact: true })).toHaveValue(book.author);
  await page.getByRole('button', { name: 'Add to my library' }).click();
  await expect(page).toHaveURL('/books/' + book.id);
  expect(pages).toEqual([1, 2]);
});

test('Books connects early and defers offscreen covers until scrolling', async ({ page }) => {
  const books = Array.from({ length: 20 }, (_, i) => ({
    ...row, book: { ...book, id: String(i), cover_id: 100 + i },
  }));
  const requested: string[] = [];
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/session/') return route.fulfill({ json: { user: owner, csrfToken: 'csrf', providers: [] } });
    if (path.endsWith('/cover/')) requested.push(path);
    return route.fulfill({ json: { owner, ...list(books) } });
  });
  await page.route('https://covers.openlibrary.org/**', route => {
    requested.push(new URL(route.request().url()).pathname);
    return route.fulfill({ status: 404 });
  });
  await page.goto('/books');
  await expect(page.locator('link[rel="preconnect"][href="https://covers.openlibrary.org"]')).toHaveCount(1);
  const last = page.locator('.book-card').last();
  await expect(last).not.toBeInViewport();
  await expect.poll(() => requested).toContain('/b/id/100-M.jpg');
  expect(requested).not.toContain('/b/id/119-M.jpg');
  await last.scrollIntoViewIfNeeded();
  await expect.poll(() => requested).toContain('/b/id/119-M.jpg');
  expect(requested.some(path => path.endsWith('/cover/'))).toBe(false);
});

test('book registration locks the form and ignores a response after leaving', async ({ page }) => {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/session/') return route.fulfill({ json: { user: owner, csrfToken: 'csrf', providers: [] } });
    if (path === '/api/books/' && route.request().method() === 'POST') {
      await wait;
      return route.fulfill({ json: row, status: 201 });
    }
    return route.fulfill({ json: list([]) });
  });
  await page.goto('/books/add');
  await page.getByRole('button', { name: 'Add manually' }).click();
  await page.getByLabel('Title', { exact: true }).fill(book.title);
  await page.getByLabel('Author', { exact: true }).fill(book.author);
  await page.getByRole('button', { name: 'Add to my library' }).click();
  await expect(page.locator('.book-form')).toHaveAttribute('inert', '');
  await Promise.all([
    page.waitForEvent('dialog').then(dialog => dialog.accept()),
    page.getByRole('link', { name: 'Explore', exact: true }).click(),
  ]);
  await expect(page.getByLabel('Search the shared catalogue')).toBeVisible();
  const done = page.waitForEvent('requestfinished', r => r.method() === 'POST' && r.url().endsWith('/api/books/'));
  release();
  await done;
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page).toHaveURL('/books/explore');
});
