import { test, expect, type Page } from '@playwright/test';

const owner = { id: 'writer', displayName: 'Writer' };
const now = '2026-12-28T08:00:00Z';
const content = { id: '55555555-5555-4555-8555-555555555555', title: 'Algebra', body: 'Example text', owner, updated_at: now, stars: [], tags: [] };
const row = { id: 3, reason: 'hate', kind: 'note', author: 'Writer', title: content.title,
  body: '<strong>Current version</strong>', reported: now, edited: true, version: now };
const list = (results: unknown[]) => ({ results, count: results.length, next: null, previous: null });

async function session(page: Page, isModerator = false) {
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
