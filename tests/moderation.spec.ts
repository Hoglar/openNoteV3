import { test, expect, type Page } from '@playwright/test';

const owner = { id: 'writer', displayName: 'Writer' };
const now = '2026-12-28T08:00:00Z';
const content = { id: '55555555-5555-4555-8555-555555555555', title: 'Algebra', body: 'Example text', owner, updated_at: now, stars: [], tags: [] };
const row = { id: 3, reason: 'hate', kind: 'note', author: 'Writer', title: content.title,
  body: '<strong>Current version</strong>', reported: now, edited: true, version: now };
const list = (results: unknown[]) => ({ results, count: results.length, next: null, previous: null });

async function session(page: Page, isModerator = false) {
  await page.route('**/api/traffic/**', route => route.fulfill({ status: 204 }));
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    user: { id: 'reader', displayName: 'Reader', needsDisplayName: false, isModerator }, csrfToken: 'csrf', providers: [],
  } }));
}

test('report notes and comments and restrict admin navigation', async ({ page }) => {
  await session(page);
  await page.route('**/api/notes/55555555-5555-4555-8555-555555555555/', route => route.fulfill({ json: content }));
  await page.route('**/api/notes/55555555-5555-4555-8555-555555555555/views/', route => route.fulfill({ status: 204 }));
  await page.route('**/api/notes/55555555-5555-4555-8555-555555555555/comments/**', route => route.fulfill({ json: list([
    { id: 'reply', owner, body: 'Example comment', created_at: now },
  ]) }));
  const reports: unknown[] = [];
  await page.route('**/api/moderation/reports/', route => {
    expect(route.request().headers()['x-csrftoken']).toBe('csrf');
    reports.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  await page.goto('/notes/55555555-5555-4555-8555-555555555555');
  for (const kind of ['note', 'comment']) {
    await page.getByLabel('More options for this ' + kind).press('Enter');
    await page.getByRole('button', { name: 'Report', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Reason').selectOption('hate');
    await dialog.getByRole('button', { name: 'Send report' }).click();
    await expect(dialog).toHaveCount(0);
  }
  expect(reports).toEqual([{ kind: 'note', target: '55555555-5555-4555-8555-555555555555', reason: 'hate' },
    { kind: 'comment', target: 'reply', reason: 'hate' }]);
  await page.goto('/admin');
  await expect(page.getByText('Access restricted')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  await page.goto('/account');
  await page.getByRole('link', { name: 'Community guidelines' }).click();
  await expect(page.getByText(/Swearing alone is allowed/)).toBeVisible();
});

test('admin checks current text, hides and restores', async ({ page }, testInfo) => {
  await session(page, true);
  await page.route('**/api/moderation/dashboard/', route => route.fulfill({ json: dashboard }));
  let hidden = false;
  await page.route('**/api/moderation/queue/**', route => {
    const req = route.request();
    if (req.method() === 'POST') {
      expect(req.postDataJSON()).toEqual({ action: hidden ? 'restore' : 'hide', version: now });
      hidden = !hidden;
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: list((req.url().includes('status=hidden') === hidden) ? [row] : []) });
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Admin' }).click();
  await page.getByRole('button', { name: 'Open reports' }).click();
  await expect(page.getByText(/Edited after reporting/)).toBeVisible();
  await expect(page.locator('.review-item pre')).toHaveText(row.body);
  await expect(page.locator('.review-item strong')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('review.png') });
  expect(await page.getByRole('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole('button', { name: 'Hide note' }).click();
  await expect(page.getByText('No open reports.')).toBeVisible();
  await page.getByRole('button', { name: 'Hidden content' }).click();
  await page.getByRole('button', { name: 'Restore note' }).click();
  await expect(page.getByText('No hidden content.')).toBeVisible();
});

const dashboard = {
  checked: now, accounts: 243, comments: 27, notes: 132, views: 2921, stars: 41, exercises: 190, tasks: 365, habits: 36, books: 79,
  traffic: Array.from({ length: 30 }, (_, i) => ({
    date: new Date(Date.parse(now) - (29 - i) * 86400000).toISOString().slice(0, 10),
    openings: i + 2, navigations: 2 * i + 5,
  })),
  growth: Array.from({ length: 30 }, (_, i) => ({
    date: new Date(Date.parse(now) - (29 - i) * 86400000).toISOString().slice(0, 10), count: (i * 7 + i * i) % 11,
  })),
};

test('admin can inspect account growth and refresh system status', async ({ page }, info) => {
  await session(page, true);
  let checks = 0;
  await page.route('**/api/moderation/dashboard/', route => route.fulfill({ json: dashboard }));
  await page.route('**/api/moderation/system/', route => route.fulfill({ json: {
    checked: now, uptimeSeconds: 912345, databaseBytes: 10485760, backup: ++checks === 1 ? '2026-12-25T02:00:00Z' : null,
    memory: { total: 4294967296, used: 2147483648 }, disk: { total: 107374182400, used: 10737418240 },
  } }));
  await page.goto('/admin');
  await expect(page.getByText('243')).toBeVisible();
  await expect(page.getByText('2,921')).toBeVisible();
  const traffic = page.getByRole('slider', { name: 'Site traffic by day' });
  await expect(page.getByText('Opens · 495')).toBeVisible();
  await expect(page.getByText('Internal views · 1,020')).toBeVisible();
  await traffic.press('Home');
  await expect(traffic).toHaveAttribute('aria-valuetext', '29 Nov · 2 opens · 5 internal views');
  const slider = page.getByRole('slider', { name: 'New accounts by day' });
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', '29 Nov · 0 new accounts');
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', '30 Nov · 8 new accounts');
  expect(checks).toBe(0);
  const checkPanel = async (name: string) => {
    expect(await page.getByRole('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(name + '.png') });
  };
  await checkPanel('dashboard');
  await page.getByRole('button', { name: 'System' }).press('Enter');
  await expect(page.getByText('Over 26 hours old')).toBeVisible();
  await expect(page.getByText('10.0 MiB')).toBeVisible();
  await expect(page.getByText('50%')).toBeVisible();
  await checkPanel('system');
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByText('Unavailable')).toBeVisible();
  expect(checks).toBe(2);
});

test('admin can open reported books and restore hidden catalogue entries', async ({ page }) => {
  await session(page, true);
  await page.route('**/api/moderation/dashboard/', route => route.fulfill({ json: dashboard }));
  const report = { ...row, kind: 'book', bookId: content.id, reason: 'pages', body: 'ISBN — · Pages 200' };
  let restored = false;
  await page.route('**/api/moderation/queue/**', route => {
    if (route.request().method() === 'POST') {
      expect(route.request().postDataJSON()).toEqual({ action: 'restore', version: now });
      restored = true;
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: list(restored ? [] : [report]) });
  });
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Open reports' }).click();
  await expect(page.getByText('Incorrect page count')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open book' })).toHaveAttribute('href', '/books/' + content.id);
  await page.getByRole('button', { name: 'Hidden content' }).click();
  await page.getByRole('button', { name: 'Restore book' }).click();
  await expect(page.getByText('No hidden content.')).toBeVisible();
});
