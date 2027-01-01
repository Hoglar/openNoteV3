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
  await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('combobox', { name: /Reading status/ })).toHaveCount(0);
  await expect(page.getByText('Page 150 of 300 · 50%')).toBeVisible();
  expect(await page.locator('.books').evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await page.screenshot({ path: info.outputPath('books.png') });
  await page.getByRole('button', { name: 'Reading', exact: true }).click();
  await expect(page.locator('.book-card')).toHaveCount(1);
  await page.getByRole('link', { name: 'Dune' }).click();
  await expect(page.locator('.book-review')).toContainText('50%');
  await expect(page.getByRole('combobox', { name: /Reading status/ })).toHaveCount(0);
});

test('My library opens on Reading and status changes only on the book page', async ({ page }, info) => {
  let mine = row;
  let fail = true;
  const other = { ...row, book: { ...book, id: 'second', title: 'Foundation', author: 'Isaac Asimov' } };
  await page.route('**/api/**', route => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    const ok = (json: unknown) => route.fulfill({ json });
    if (pathname === '/api/auth/session/') return ok({ user: owner, csrfToken: 'csrf', providers: [] });
    if (pathname === '/api/books/library/') {
      const filter = searchParams.get('status');
      return ok({ owner, ...list([mine, other].filter(item => !filter || item.status === filter)) });
    }
    if (pathname === '/api/books/' + book.id + '/shelf/') {
      expect(request.method()).toBe('PATCH');
      expect(request.headers()['x-csrftoken']).toBe('csrf');
      const data = request.postDataJSON();
      expect(data).toMatchObject({ action: 'status', previous: mine.status, reading: 1 });
      if (fail) { fail = false; return route.fulfill({ status: 503, json: {} }); }
      mine = { ...mine, status: data.status };
      return ok(mine);
    }
    if (pathname === '/api/books/' + book.id + '/') {
      return ok({ ...book, mine, reading: Number(mine.status === 'reading'), finished: 0, ratings: 1, average: 5, notes: 0 });
    }
    if (pathname.startsWith('/api/map/')) return ok([]);
    return ok(list([]));
  });
  await page.goto('/books');
  const reading = page.getByRole('button', { name: 'Reading', exact: true });
  const picker = page.getByRole('combobox', { name: 'Reading status for Dune' });
  const dune = page.getByRole('link', { name: 'Dune' });
  const card = page.locator('.book-card').filter({ has: dune });
  await expect(reading).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/Progress is public/)).toBeVisible();
  await expect(page.locator('.book-card')).toHaveCount(2);
  await expect(page.locator('.book-card select')).toHaveCount(0);
  await expect(card).toContainText('Page 150 of 300 · 50%');
  expect(await page.locator('.books').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('reading.png') });
  await dune.press('Enter');
  await expect(picker).toHaveValue('reading');
  await picker.selectOption('want');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(picker).toHaveValue('reading');
  await picker.selectOption('want');
  await expect(page.getByText(/Page 150 saved/)).toBeVisible();
  await page.getByRole('link', { name: 'My library' }).click();
  await expect(page.locator('.book-card')).toHaveCount(1);
  await expect(dune).toHaveCount(0);
  await page.getByRole('button', { name: 'Want to read', exact: true }).press('Enter');
  await expect(card).toContainText('Want to read');
  await expect(picker).toHaveCount(0);
  await dune.click();
  await expect(picker).toHaveValue('want');
  await expect(page.getByText(/Page 150 saved/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('want.png') });
  await picker.press('ArrowUp');
  await expect(page.getByLabel('Current page')).toHaveValue('150');
  await picker.selectOption('finished');
  await expect(picker).toHaveValue('finished');
  await page.getByRole('link', { name: 'My library' }).click();
  await expect(reading).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.locator('.book-card')).toHaveCount(2);
  await expect(card).toContainText('Finished');
  await expect(picker).toHaveCount(0);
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

test('readers report errors and update progress without editing the catalogue', async ({ page }, info) => {
  let mine = { ...row, page_count: 400 };
  let loads = 0;
  await page.route('**/api/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const ok = (json: unknown) => route.fulfill({ json });
    if (path === '/api/auth/session/') return ok({ user: owner, csrfToken: 'csrf', providers: [] });
    if (path === `/api/books/${book.id}/`) {
      loads++;
      return ok({ ...book, mine, reading: 1, finished: 0, ratings: 1, average: 5, notes: 0 });
    }
    if (path.endsWith('/shelf/')) {
      const data = request.postDataJSON();
      expect(request.method()).toBe('PATCH');
      expect(data.action).toBe('progress');
      mine = { ...mine, readings: [{ ...row.readings[0], page: data.page }] };
      return ok(mine);
    }
    if (path.startsWith('/api/map/')) return ok([]);
    return ok(list(path.endsWith('/community/') ? [mine] : []));
  });
  await page.goto('/books/' + book.id);
  await page.route('**/api/moderation/reports/', route => {
    expect(route.request().postDataJSON()).toEqual({ kind: 'book', target: book.id, reason: 'pages' });
    return route.fulfill({ status: 204 });
  });
  await page.getByLabel('More options for this book').press('Enter');
  await expect(page.getByRole('button', { name: /Edit book|Edit page count|Hide book|Delete book/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Report incorrect information' }).click();
  await page.getByLabel('Reason').selectOption('pages');
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Report sent for review.')).toBeVisible();
  await expect(page.getByLabel('Current page')).toHaveAttribute('max', '400');
  await page.getByLabel('Current page').fill('350');
  await page.getByRole('button', { name: 'Update progress' }).click();
  await expect(page.getByText('Page 350 of 400 · 88%')).toHaveCount(2);
  await expect(page.locator('.book-profile')).toContainText('400 pages (my edition)');
  expect(loads).toBe(1);
  await page.screenshot({ path: info.outputPath('my-edition.png'), fullPage: true });
});

test('open a book star directly and remove map links without a shelf entry', async ({ page }) => {
  const topics = [{ id: 'a', title: 'Fiction' }, { id: 'b', title: 'Reading' }];
  const deleted: string[] = [];
  await page.route('**/api/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const ok = (json: unknown) => route.fulfill({ json });
    if (path === '/api/auth/session/') return ok({ user: owner, csrfToken: 'csrf', providers: [] });
    if (request.method() === 'DELETE') {
      deleted.push(path);
      return route.fulfill({ status: 204 });
    }
    if (path === '/api/map/') return ok({ owner, connections: [],
      entries: topics.map((star, index) => ({ star, x: 25 + 50 * index, y: 70 })),
      books: [{ ...book, topics: ['a', 'b'], x: 50, y: 25 }] });
    if (path === `/api/map/books/${book.id}/`) return ok(topics);
    if (path === `/api/books/${book.id}/`) return ok({ ...book, mine: null, reading: 0, finished: 0, ratings: 0, notes: 0 });
    return ok(list([]));
  });
  await page.goto('/easy-work');
  const point = page.getByRole('button', { name: 'Book: Dune' });
  await point.hover();
  await expect(point.locator('.star-name')).toBeVisible();
  await expect(page.locator('.constellations line')).toHaveCount(2);
  await point.click();
  await expect(page).toHaveURL('/books/' + book.id);
  await page.getByRole('button', { name: 'Unlink Fiction' }).click();
  await expect(page.getByRole('link', { name: 'Fiction' })).toHaveCount(0);
  const remove = page.getByRole('button', { name: 'Remove from map' });
  page.once('dialog', dialog => dialog.dismiss());
  await remove.click();
  await expect(remove).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await remove.click();
  await expect(remove).toHaveCount(0);
  expect(deleted).toEqual([`/api/map/a/books/${book.id}/`, `/api/map/books/${book.id}/`]);
});

test('rapid catalogue input sends only the settled search', async ({ page }) => {
  const searches: string[] = [];
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/auth/session/') return route.fulfill({ json: { user: null, csrfToken: 'csrf', providers: [] } });
    const q = url.searchParams.get('q');
    if (url.pathname === '/api/books/' && q) searches.push(q);
    return route.fulfill({ json: list(q === 'Dune' ? [book] : []) });
  });
  await page.goto('/books/explore');
  const search = page.getByRole('searchbox');
  await search.pressSequentially('Dune');
  await expect(search).toHaveValue('Dune');
  await expect(page.locator('.book-card')).toHaveCount(1);
  expect(searches).toEqual(['Dune']);
});

test('admin edits shared metadata, hides used books and deletes only unused books', async ({ page }, info) => {
  const version = '2026-12-29T19:30:00Z';
  let inUse = true;
  let pages = 300;
  const actions: string[] = [];
  await page.route('**/api/**', route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const ok = (json: unknown) => route.fulfill({ json });
    if (path === '/api/auth/session/') return ok({ user: { ...owner, isModerator: true }, csrfToken: 'csrf', providers: [] });
    if (path === `/api/books/${book.id}/`) return ok({ ...book, pages, mine: null, management: { version, inUse },
      reading: inUse ? 1 : 0, finished: 0, ratings: 0, notes: 0 });
    if (path === `/api/books/${book.id}/manage/`) {
      const data = req.postDataJSON();
      expect(data.version).toEqual(version);
      actions.push(data.action);
      if (data.action === 'edit') {
        expect(data.fields).toEqual({ title: book.title, author: book.author, pages: 410, isbn: '' });
        pages = data.fields.pages;
      }
      return route.fulfill({ status: 204 });
    }
    return ok(path.startsWith('/api/map/') ? [] : list([]));
  });
  const menu = page.getByLabel('More options for this book');
  await page.goto('/books/' + book.id);
  await menu.click();
  await expect(page.getByRole('button', { name: 'Delete book' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit book' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Pages').fill('410');
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await expect(dialog.getByRole('button', { name: 'Save book' })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('book-admin.png') });
  await dialog.getByRole('button', { name: 'Save book' }).click();
  await expect(page.getByText('410 pages')).toBeVisible();
  await menu.click();
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Hide book' }).click();
  await expect(page).toHaveURL('/books/explore');
  inUse = false;
  await page.goto('/books/' + book.id);
  await menu.click();
  const remove = page.getByRole('button', { name: 'Delete book' });
  page.once('dialog', d => d.dismiss());
  await remove.click();
  expect(actions).toEqual(['edit', 'hide']);
  page.once('dialog', d => d.accept());
  await remove.click();
  await expect(page).toHaveURL('/books/explore');
  expect(actions).toEqual(['edit', 'hide', 'delete']);
});
