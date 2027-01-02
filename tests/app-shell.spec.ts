import { test, expect } from '@playwright/test';

const anonymousSession = {
  user: null, csrfToken: 'test-csrf',
  providers: [{ id: 'google', name: 'Google', enabled: false }, { id: 'github', name: 'GitHub', enabled: false }],
};

// UI contract tests; PostgreSQL and OAuth callback handling are tested in backend/.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/traffic/**', route => route.fulfill({ status: 204 }));
  await page.route('**/api/auth/session/', route => route.fulfill({ json: anonymousSession }));
  await page.route(/\/api\/(notes|stars|map|map-owners)\/(\?.*)?$/, route => route.fulfill({
    json: new URL(route.request().url()).pathname === '/api/map/'
      ? { owner: null, entries: [], connections: [] }
      : { count: 0, next: null, previous: null, results: [] },
  }));
});

test('start page, client navigation and browser history', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'openNote', exact: true })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Explore openNote' })).toBeVisible();
  await expect(page.locator('nav [aria-current="page"]')).toHaveCount(0);

  // A full reload destroys this marker. It must survive client navigation.
  await page.evaluate(() => Reflect.set(window, '__navigationMarker', 'same-document'));
  await page.getByRole('link', { name: 'Notes', exact: true }).click();
  await expect(page).toHaveURL('/notes');
  await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Notes', exact: true })).toHaveAttribute('aria-current', 'page');
  const menu = page.getByRole('complementary');
  const menuBackground = await menu.evaluate(el => getComputedStyle(el).backgroundImage);
  await page.getByRole('link', { name: 'Easy Work', exact: true }).click();
  await expect(page).toHaveURL('/easy-work');
  await expect(page.getByRole('heading', { name: 'Easy Work', exact: true })).toBeVisible();
  await expect(page.locator('.app-shell')).toHaveCSS('background-image', /night-sky/);
  for (const panel of [menu, main]) {
    await expect(panel).toHaveCSS('background-image', 'none');
    await expect(panel).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
  await page.goBack();
  await expect(page).toHaveURL('/notes');
  await expect(menu).toHaveCSS('background-image', menuBackground);
  await page.goForward();
  await expect(page).toHaveURL('/easy-work');
  expect(await page.evaluate(() => Reflect.get(window, '__navigationMarker'))).toBe('same-document');
  await page.getByRole('link', { name: 'openNote – home' }).click();
  await expect(main.getByRole('heading', { name: 'openNote', exact: true })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Explore openNote' })).toBeVisible();
});

test('privacy notice is readable before sign-in and without session data', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Privacy notice' }).press('Enter');
  await expect(page).toHaveURL('/privacy');
  await expect(page).toHaveTitle('Privacy notice · openNote');
  await page.route('**/api/auth/session/', route => route.abort());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Privacy notice' })).toBeVisible();
  await expect(page.getByText(/openNote is in public beta/)).toBeVisible();
  await expect(page.getByText(/last updated/i)).toBeVisible();
  await expect(page.locator('.page-heading')).not.toContainText(/draft|utkast/i);
  await expect(page.getByRole('heading', { name: 'Star drafts' })).toBeVisible();
  await expect(page.getByText(/temporary draft in session storage/)).toBeVisible();
  await expect(page.getByText(/Your Google ID stays private/)).toBeVisible();
  await expect(page.getByText(/daily job removes expired session records/)).toBeVisible();
  await expect(page.getByRole('link', { name: /transfer safeguards/ })).toHaveAttribute('href', 'https://policies.google.com/privacy/frameworks');
  await expect(page.getByText(/You can object to processing/)).toBeVisible();
  await expect(page.getByText(/Martin Høghaug Larsen operates openNote/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'martin.hoglar@gmail.com' })).toHaveAttribute('href', 'mailto:martin.hoglar@gmail.com');
  await expect(page.getByRole('heading', { name: 'Deleting your data' })).toBeVisible();
  await expect(page.getByText(/remove\s+server backups after 30 days/)).toBeVisible();
  await expect(page.getByText(/Older logs are replaced as log files fill up/)).toBeVisible();
  await expect(page.getByText(/Inactivity does not automatically delete/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'Back to sign in' }).click();
  await expect(page).toHaveURL('/login');
});

test('public deep links, reload and unknown URL', async ({ page }) => {
  for (const [path, title] of [['/notes', 'Notes'], ['/easy-work', 'Easy Work'], ['/login', 'Sign in']]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(page.getByRole('complementary').getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
  }
  await page.route('**/api/profiles/**', route => route.fulfill({ status: 404, json: {} }));
  await page.goto('/does-not-exist');
  await expect(page.getByRole('heading', { name: 'Siden finnes ikke' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Apps' })).toBeVisible();
  await page.getByRole('link', { name: 'Til startsiden' }).click();
  await expect(page).toHaveURL('/');
});

test('server session survives reload; failed logout preserves state', async ({ page }) => {
  let signedIn = true;
  let failLogout = true;
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    ...anonymousSession,
    user: signedIn ? { id: 'test-id', displayName: 'Månestjerne', needsDisplayName: false } : null,
  } }));
  await page.route('**/api/auth/logout/', async route => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers()['x-csrftoken']).toBe('test-csrf');
    if (failLogout) await route.fulfill({ status: 503, json: {} });
    else { signedIn = false; await route.fulfill({ json: { user: null, csrfToken: 'new-csrf' } }); }
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await page.getByRole('link', { name: 'Easy Work', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('openNote:star-draft:test', 'kept'));
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('alert')).toContainText('Try again');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('openNote:star-draft:test'))).toBe('kept');
  failLogout = false;
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  expect(await page.evaluate(() => sessionStorage.getItem('openNote:star-draft:test'))).toBeNull();
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
});

test('unconfigured providers and network retry are clear', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeDisabled();
  await expect(page.getByText('Google sign-in is not configured yet.')).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await page.route('**/api/auth/session/', route => route.fulfill({ status: 503, json: {} }));
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Could not check');
  await page.route('**/api/auth/session/', route => route.fulfill({ json: anonymousSession }));
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeDisabled();
});

test('new user chooses a permanent username with validation feedback', async ({ page }) => {
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    ...anonymousSession, user: { id: 'test-id', displayName: '', needsDisplayName: true },
  } }));
  await page.goto('/');
  await page.getByRole('link', { name: 'My account' }).click();
  await expect(page).toHaveURL('/account');
  await expect(page.getByLabel('Username', { exact: true })).toBeVisible();
  let failure: 'validation' | 'taken' | null = 'validation';
  await page.route('**/api/auth/profile/', async route => {
    if (failure === 'validation') await route.fulfill({ status: 400, json: {} });
    else if (failure === 'taken') await route.fulfill({ status: 409, json: { error: 'Brukernavnet er opptatt. Velg et annet.' } });
    else {
      expect(route.request().postDataJSON()).toEqual({ displayName: 'Månestjerne' });
      expect(route.request().headers()['x-csrftoken']).toBe('test-csrf');
      await route.fulfill({ json: { user: { id: 'test-id', displayName: 'Månestjerne', needsDisplayName: false } } });
    }
  });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Choose a username' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete account…' })).toHaveCount(0);
  await expect(page.getByText('Your username is permanent once you save it.')).toBeVisible();
  await page.getByLabel('Username', { exact: true }).fill('Månestjerne');
  await page.getByRole('button', { name: 'Save permanent username' }).click();
  await expect(page.getByRole('alert')).toContainText('2–40 characters');
  failure = 'taken';
  await page.getByRole('button', { name: 'Save permanent username' }).click();
  await expect(page.getByRole('alert')).toContainText('That username is taken');
  await expect(page.getByLabel('Username', { exact: true })).toHaveValue('Månestjerne');
  failure = null;
  await page.getByRole('button', { name: 'Save permanent username' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
});

test('returning user opens their profile and account settings by keyboard', async ({ page }) => {
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    ...anonymousSession, user: { id: 'test-id', displayName: 'Månestjerne', needsDisplayName: false },
  } }));
  await page.goto('/login');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'openNote', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Explore openNote' })).toBeVisible();
  await page.route('**/api/profiles/**', route => route.fulfill({ json: {
    id: 'test-id', displayName: 'Månestjerne', overview: {
      bio: '', notes: [], stars: [], edges: [], reading: [], activity: [], counts: { notes: 0, stars: 0, books: 0 },
    },
  } }));
  await page.getByRole('link', { name: 'My profile' }).press('Enter');
  await expect(page).toHaveURL('/M%C3%A5nestjerne');
  await page.getByRole('link', { name: 'Account settings' }).press('Enter');
  await expect(page).toHaveURL('/account');
  await expect(page.getByRole('heading', { name: 'Signed in as Månestjerne' })).toBeVisible();
  await expect(page.getByText('Your username is permanent and appears on the content you share.')).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save permanent username' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Privacy notice' }).click();
  await page.getByRole('link', { name: 'Back to my account' }).click();
  await expect(page).toHaveURL('/account');
});

test('provider login posts CSRF and a fixed callback', async ({ page }) => {
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    ...anonymousSession, providers: [{ id: 'google', name: 'Google', enabled: true }],
  } }));
  await page.route('**/_allauth/browser/v1/auth/provider/redirect', async route => {
    expect(route.request().method()).toBe('POST');
    const form = new URLSearchParams(route.request().postData() ?? '');
    expect(Object.fromEntries(form)).toEqual({ provider: 'google', process: 'login', callback_url: '/login', csrfmiddlewaretoken: 'test-csrf' });
    await route.fulfill({ status: 302, headers: { location: '/login?error=provider' } });
  });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('alert')).toContainText('cancelled or failed');
});

test('responsive panels, centered openNote, and keyboard navigation', async ({ page }, testInfo) => {
  await page.goto('/');
  const mobile = testInfo.project.name === 'mobile';
  const panel = await page.getByRole('main').boundingBox();
  const heading = await page.getByRole('heading', { name: 'openNote' }).boundingBox();
  const status = await page.getByRole('button', { name: 'Explore openNote' }).boundingBox();
  expect(panel).not.toBeNull();
  expect(heading).not.toBeNull();
  expect(status).not.toBeNull();
  expect(status!.y).toBeGreaterThan(heading!.y + heading!.height);
  expect(Math.abs(status!.x + status!.width / 2 - (panel!.x + panel!.width / 2))).toBeLessThan(2);
  expect(panel!.x).toBe(56);
  expect(Math.abs(heading!.x + heading!.width / 2 - (panel!.x + panel!.width / 2))).toBeLessThan(2);
  expect(Math.abs(heading!.y + heading!.height / 2 - (panel!.y + panel!.height / 2))).toBeLessThan(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.locator('.nav-label').first()).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath('startside.png') });

  if (!mobile) {
    for (const name of ['openNote – home', 'Notes', 'Easy Work', 'Todo', 'Habits', 'Books', 'Sign in']) {
      const item = page.getByRole('link', { name, exact: true });
      await expect(item.locator('.nav-tooltip')).toBeHidden();
      await item.hover();
      await expect(item.locator('.nav-tooltip')).toBeVisible();
      expect(await page.getByRole('main').boundingBox()).toEqual(panel);
      await page.mouse.move(600, 300);
      await expect(item.locator('.nav-tooltip')).toBeHidden();
    }
  }

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'openNote – home' })).toBeFocused();
  await page.keyboard.press('Tab');
  const notes = page.getByRole('link', { name: 'Notes', exact: true });
  await expect(notes).toBeFocused();
  expect(await notes.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
  await expect(notes.locator('.nav-tooltip')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/notes');
  await expect(page.getByRole('heading', { name: 'No notes yet' })).toBeVisible();
  // Remove hover/focus tooltips from the visual review of the content page.
  await page.getByRole('main').focus();
  await page.screenshot({ path: testInfo.outputPath('notater.png') });

  // Simulate future long content to check the shell's scrolling contract.
  const sidebar = page.getByRole('complementary');
  const before = await sidebar.boundingBox();
  await page.getByRole('main').evaluate(el => {
    const longContent = document.createElement('div');
    longContent.style.height = '2000px';
    el.append(longContent);
    el.scrollTop = 500;
  });
  expect(await page.getByRole('main').evaluate(el => el.scrollTop)).toBe(500);
  expect(await sidebar.boundingBox()).toEqual(before);
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeInViewport();
});

test('account deletion explains shared effects and requires confirmation', async ({ page }) => {
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    ...anonymousSession, user: { id: 'test-id', displayName: 'Månestjerne', needsDisplayName: false },
  } }));
  let requests = 0;
  await page.route('**/api/auth/delete/', async route => {
    requests++;
    expect(route.request().postDataJSON()).toEqual({ confirmAccountId: 'test-id' });
    expect(route.request().headers()['x-csrftoken']).toBe('test-csrf');
    await route.fulfill({ json: { user: null, csrfToken: 'next-token' } });
  });
  await page.route('**/accounts/delete/verify/', async route => {
    const data = new URLSearchParams(route.request().postData()!);
    expect(data.get('confirmAccountId')).toBe('test-id');
    expect(data.get('csrfmiddlewaretoken')).toBe('test-csrf');
    await page.route('**/api/auth/session/', r => r.fulfill({ json: {
      ...anonymousSession, deletionVerified: true, user: { id: 'test-id', displayName: 'Månestjerne', needsDisplayName: false },
    } }));
    await route.fulfill({ status: 303, headers: { location: '/account?delete=confirm' } });
  });
  await page.goto('/account');
  await page.getByRole('button', { name: 'Delete account…' }).click();
  await expect(page.getByText(/other people’s comments on your notes/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(requests).toBe(0);
  await page.getByRole('button', { name: 'Delete account…' }).click();
  await expect(page.getByRole('button', { name: 'Delete account permanently' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Verify my account' }).click();
  await expect(page.getByRole('button', { name: 'Delete account permanently' })).toBeVisible();
  expect(requests).toBe(0);
  await page.evaluate(() => sessionStorage.setItem('openNote:star-draft:test', 'kept'));
  await page.getByRole('button', { name: 'Delete account permanently' }).click();
  await expect(page.getByText('Your openNote account has been deleted.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  expect(requests).toBe(1);
  expect(await page.evaluate(() => sessionStorage.getItem('openNote:star-draft:test'))).toBeNull();
});

test('traffic distinguishes loads from navigation without submitting paths or filters', async ({ page }) => {
  const actions: string[] = [];
  await page.route('**/api/traffic/**', route => {
    const req = route.request();
    expect(req.method()).toBe('POST');
    expect(req.headers()['x-csrftoken']).toBe('test-csrf');
    expect(req.headers().referer).toBe(new URL(req.url()).origin + '/');
    expect(req.postData()).toBeNull();
    actions.push(new URL(req.url()).pathname);
    return route.fulfill({ status: 204 });
  });
  await page.goto('/notes?tag=foo');
  await expect.poll(() => actions.length).toBe(1);
  await page.getByLabel('Topics', { exact: true }).fill('algebra');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/tag=algebra/);
  await page.getByRole('link', { name: 'Easy Work', exact: true }).click();
  await expect.poll(() => actions.length).toBe(2);
  await page.reload();
  await expect.poll(() => actions).toEqual(['/api/traffic/open/', '/api/traffic/navigate/', '/api/traffic/open/']);
});

test('menu intent loads only code and the map directory waits for navigation below the sky', async ({ page }) => {
  const paths: string[] = [];
  page.on('request', req => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith('/api/') && !path.startsWith('/api/traffic/')) paths.push(path);
  });
  await page.goto('/');
  const easy = page.getByRole('link', { name: 'Easy Work', exact: true });
  const loaded = page.waitForResponse(r => /\/assets\/EasyWorkPage-.*\.js$/.test(r.url()));
  await easy.focus();
  await loaded;
  expect(paths).toEqual(['/api/auth/session/']);
  await easy.press('Enter');
  await expect(page.locator('.sky-empty')).toBeVisible();
  expect(paths).toEqual(['/api/auth/session/', '/api/map/']);
  await page.getByRole('link', { name: /Star library/ }).press('Enter');
  await expect(page.getByText('No maps found.')).toBeVisible();
  await expect(page.getByText('No stars found.')).toBeVisible();
});

test('returning to a map shows a public preview until the fresh response, then logout clears it', async ({ page }) => {
  let signedIn = true;
  const owner = { id: '1', displayName: 'Ada' };
  await page.route('**/api/auth/session/', route => route.fulfill({ json: { ...anonymousSession, user: owner } }));
  await page.route('**/api/auth/logout/', route => {
    signedIn = false;
    return route.fulfill({ json: { csrfToken: 'out' } });
  });
  let requests = 0;
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  let loggedOut!: () => void;
  const afterLogout = new Promise<void>(resolve => { loggedOut = resolve; });
  await page.route('**/api/map/', async route => {
    const count = ++requests;
    if (!signedIn) {
      await afterLogout;
      return route.fulfill({ json: { owner: null, entries: [], connections: [] } });
    }
    if (count === 2) await wait;
    return route.fulfill({ json: { owner, connections: [],
      entries: [{ star: { id: 'star', title: 'Version ' + count }, x: 50, y: 50, light: 1 }] } });
  });
  await page.goto('/easy-work');
  const glow = page.locator('.practice-glow');
  await expect(glow).toHaveCSS('opacity', '1');
  await page.locator('.brand').click();
  const easy = page.getByRole('link', { name: 'Easy Work', exact: true });
  await easy.click();
  await expect(page.getByRole('button', { name: 'Version 1' })).toBeVisible();
  await expect(glow).toHaveCSS('opacity', '0');
  release();
  await expect(page.getByRole('button', { name: 'Version 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await easy.click();
  await expect(page.locator('.map-screen [role=status]')).toBeVisible();
  await expect(page.locator('.sky-star')).toHaveCount(0);
  loggedOut();
  await expect(page.locator('.sky-empty')).toBeVisible();
});

test('direct map entry fetches in parallel with the session and rejects expired previews', async ({ page }) => {
  let finishSession!: () => void;
  const waiting = new Promise<void>(resolve => { finishSession = resolve; });
  await page.route('**/api/auth/session/', async route => {
    await waiting;
    await route.fulfill({ json: anonymousSession });
  });
  let count = 0;
  let finishMap!: () => void;
  const delayed = new Promise<void>(resolve => { finishMap = resolve; });
  await page.route('**/api/map/', async route => {
    if (++count > 1) await delayed;
    await route.fulfill({ json: { owner: null, entries: [], connections: [] } });
  });
  await page.clock.install();
  await page.goto('/easy-work');
  await expect(page.locator('.sky-empty')).toBeVisible();
  finishSession();
  await page.locator('.brand').click();
  await page.clock.fastForward(16_000);
  await page.locator('.app-nav a[href="/easy-work"]').click();
  await expect(page.locator('.map-screen [role=status]')).toBeVisible();
  await expect(page.locator('.sky-empty')).toHaveCount(0);
  finishMap();
  await expect(page.locator('.sky-empty')).toBeVisible();
  expect(count).toBe(2);
});

test('refresh failure removes the Notes preview and retry gets new data', async ({ page }) => {
  let reads = 0;
  await page.route('**/api/notes/*', route => {
    if (++reads === 2) return route.fulfill({ status: 503, json: {} });
    const note = { id: '1', title: 'Revision ' + reads, tags: [], view_count: 0, excerpt: '', updated_at: '2027-01-01',
      owner: { id: '1', displayName: 'Ada' } };
    return route.fulfill({ json: { count: 1, results: [note] } });
  });
  await page.goto('/notes');
  await expect(page.locator('.note-card')).toContainText('Revision 1');
  await page.locator('.brand').click();
  await page.locator('.app-nav a[href="/notes"]').click();
  const error = page.getByRole('alert');
  await expect(error).toBeVisible();
  await expect(page.locator('.note-card')).toHaveCount(0);
  await error.getByRole('button').click();
  await expect(page.locator('.note-card')).toContainText('Revision 3');
});

test('intro examples work locally and arrows keep focus inside the guide', async ({ page }, info) => {
  const requests: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/^\/api\/(?!traffic|auth)|MarkdownRenderer/.test(path)) requests.push(path);
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const main = page.getByRole('main');
  const start = main.getByRole('button', { name: 'Explore openNote' });
  await expect(start).toBeInViewport();
  await start.press('Enter');
  const notes = main.getByRole('region', { name: 'Notes' });
  await expect(notes).toBeFocused();
  await expect(notes.getByRole('img', { name: /Graph from/ })).toBeInViewport();
  await page.screenshot({ path: info.outputPath('intro-notes.png') });
  await main.getByRole('button', { name: 'Next · Easy Work' }).click();
  await main.getByRole('button', { name: 'Signals', exact: true }).click();
  await expect(main.locator('.sky line')).toHaveCount(3);
  await main.getByRole('button', { name: 'Next · Books' }).click();
  await main.getByRole('button', { name: /Calculus/ }).click();
  await expect(main.getByText('Page 57 of 328')).toBeInViewport();
  await main.getByRole('button', { name: 'Next · Todo' }).click();
  await main.getByLabel('Add three harmonics').check();
  await expect(main.getByText('2 of 5 checked')).toBeInViewport();
  await main.getByRole('button', { name: 'Next · Habits' }).click();
  await main.getByRole('button', { name: 'Check in today' }).click();
  await expect(main.getByText('9 days')).toBeInViewport();
  await main.getByRole('button', { name: 'Next · Get started' }).click();
  await main.getByRole('button', { name: 'Back to top' }).press('Enter');
  await expect(start).toBeInViewport();
  expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(requests).toEqual([]);
  await start.click();
  await main.getByRole('link', { name: 'Explore notes' }).click();
  await expect(page).toHaveURL('/notes');
  await expect(main.getByRole('heading', { name: 'Notes', exact: true })).toBeInViewport();
});
