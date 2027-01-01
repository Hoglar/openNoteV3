import { expect, test, type Page } from '@playwright/test';
import type { Habit, Day } from '../src/features/habits/types';

const today = '2026-12-25';
async function session(page: Page, signedIn = true) {
  await page.route('**/api/traffic/**', route => route.fulfill({ status: 204 }));
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    user: signedIn ? { id: 'ada', displayName: 'Ada', needsDisplayName: false } : null,
    providers: [], csrfToken: 'test-token',
  } }));
}

test('Habits keeps guest navigation private', async ({ page }) => {
  await session(page, false);
  let requests = 0;
  await page.route('**/api/habits/**', route => { requests++; return route.abort(); });
  await page.goto('/');
  await page.getByRole('link', { name: 'Habits', exact: true }).click();
  await page.getByRole('link', { name: 'Sign in to use Habits' }).click();
  await expect(page).toHaveURL('/login');
  expect(requests).toBe(0);
});

for (const strict of [true, false]) test(`create, measure and correct a private habit (strict=${strict})`, async ({ page }, testInfo) => {
  await session(page);
  const habits: Habit[] = [];
  let amount: number | null = null;
  let failed = false;
  const days = (year: number, count: number) => Array.from({ length: count }, (_, i): Day => {
    const date = new Date(count === 30 ? Date.UTC(2026, 11, 25 - 29 + i) : Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10);
    if (date === today) return { date, amount, status: amount === null ? 'empty' : amount >= 30 ? 'reached' : 'recorded' };
    return { date, amount: null, status: date > today ? 'off' : 'empty' };
  });
  await page.route('**/api/habits/**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const year = Number(url.searchParams.get('year') || 2026);
    if (req.method() === 'POST') {
      expect(req.headers()['x-csrftoken']).toBe('test-token');
      const data = req.postDataJSON();
      if (url.pathname === '/api/habits/') {
        habits.push({ ...data, id: 'one', days: [] });
        return route.fulfill({ json: habits[0], status: 201 });
      }
      if (url.pathname === '/api/habits/one/increase-goal/') {
        expect(data.goal).toBe('40');
        habits[0].goal = data.goal;
        return route.fulfill({ status: 204 });
      }
      if (!failed) { failed = true; return route.fulfill({ status: 503, json: {} }); }
      expect(data.date).toBe(today);
      amount = (data.operation === 'add' ? (amount || 0) : 0) + Number(data.amount);
      return route.fulfill({ status: 204 });
    }
    if (url.pathname === '/api/habits/') return route.fulfill({ json: { today,
      habits: habits.map(h => ({ ...h, days: days(2026, 30) })) } });
    return route.fulfill({ json: { today, habit: { ...habits[0], days: days(year, 365),
      stats: { current: 1, best: 2, completed: 12, rate: 65 } } } });
  });
  await page.goto('/habits');
  await page.getByRole('button', { name: /New habit/ }).click();
  await page.getByLabel('Name', { exact: true }).fill('Reading');
  await page.getByLabel('Tracking').selectOption('measure');
  await page.getByLabel('Unit').fill('minutes');
  await page.getByLabel('Daily goal').fill('30');
  if (strict) await page.getByLabel('Require goal').check();
  await page.getByLabel('Frequency').selectOption('weekly');
  await page.getByLabel('Start date').fill('2025-12-01');
  await page.getByRole('button', { name: 'Violet' }).click();
  await page.getByRole('button', { name: 'Create habit' }).click();
  await expect(page.locator('.habit-cell')).toHaveCount(30);
  expect(habits[0]).toMatchObject({ frequency: 'weekly', target: 3, strict, unit: 'minutes', color: '#bc9aff' });
  const current = page.locator('[aria-current=date]');
  await expect(current).toBeInViewport({ ratio: 0.95 });
  await current.press('Enter');
  const field = page.getByLabel('Amount (minutes)');
  await expect(page.getByRole('button', { name: 'Mark complete' })).toHaveCount(strict ? 0 : 1);
  await field.fill('15');
  const add = page.getByRole('button', { name: 'Add amount' });
  await add.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(field).toHaveValue('15');
  await add.click();
  await expect(current).toHaveClass(/recorded/);
  await current.click();
  await field.fill('20');
  await add.click();
  await expect(current).toHaveClass(/reached/);
  await expect(current).toHaveText('◇');
  await expect(current).toHaveAccessibleName(/35 minutes/);
  await current.click();
  await expect(page.getByRole('button', { name: 'Undo completion' })).toHaveCount(0);
  await field.fill('5');
  await page.getByRole('button', { name: 'Replace total' }).click();
  await expect(current).toHaveClass(/recorded/);
  await page.getByRole('link', { name: 'Reading' }).click();
  await expect(page.locator('.habit-chart button')).toHaveCount(1);
  await expect(page.locator('.habit-grid button')).toHaveCount(365);
  await expect(page.getByText('65%')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath(`habits-${strict}.png`) });
  expect(await page.getByRole('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole('button', { name: 'Increase goal' }).click();
  const next = page.getByLabel('New daily goal (minutes)');
  await next.fill('25');
  const raise = page.getByRole('button', { name: 'Save higher goal' });
  await expect(raise).toBeDisabled();
  await next.fill('40');
  await raise.click();
  await expect(page.getByText(/Goal 40 minutes/)).toBeVisible();
  await page.getByRole('button', { name: 'Previous year' }).click();
  await expect(page.getByRole('heading', { name: '2025' })).toBeVisible();
});

test('past days are read only and slips can be changed today', async ({ page }) => {
  await session(page);
  let slipped = false;
  await page.route('**/api/habits/**', route => {
    const request = route.request();
    if (request.method() === 'POST') {
      expect(request.postDataJSON()).toEqual({ date: today, operation: slipped ? 'unmark' : 'mark' });
      slipped = !slipped;
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: { today, habits: [{
      id: 'two', name: 'No candy', color: '#bc9aff', frequency: 'daily', kind: 'avoid',
      days: [{ date: '2026-12-24', status: 'done', amount: null },
        { date: today, status: slipped ? 'slip' : 'pending', amount: null }],
    }] } });
  });
  await page.goto('/habits');
  const previous = page.locator('.habit-cell').first();
  await previous.click();
  await expect(page.getByText(/This day is locked/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register slip' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  const current = page.locator('.habit-cell').last();
  await current.click();
  await page.getByRole('button', { name: 'Register slip' }).click();
  await expect(current).toHaveClass(/slip/);
  await current.click();
  await page.getByRole('button', { name: 'Undo slip' }).click();
  await expect(current).toHaveClass(/pending/);
});

test('shared calendar keeps names aligned without a totals row', async ({ page }, testInfo) => {
  await session(page);
  const habits = ['Reading', 'Workout', 'Meditation', 'No candy'].map((name, i) => ({
    id: String(i), name, frequency: 'daily', color: ['#79baff', '#99da83', '#bc9aff', '#ffbd69'][i],
    days: Array.from({ length: 30 }, (_, j) => ({
      date: new Date(Date.parse(today) - (29 - j) * 86400000).toISOString().slice(0, 10),
      status: (j + i) % 2 === 0 ? 'done' : i === 3 ? 'slip' : 'empty', amount: null,
    })),
  }));
  await page.route('**/api/habits/', route => route.fulfill({ json: { today, habits } }));
  await page.goto('/habits');
  const table = page.getByRole('table');
  await expect(table.locator('time')).toHaveCount(30);
  await expect(table.locator('tbody tr')).toHaveCount(4);
  await expect(table.locator('tfoot')).toHaveCount(0);
  await expect(table.locator('[aria-current=date]').last()).toBeInViewport({ ratio: 0.95 });
  await page.screenshot({ path: testInfo.outputPath('overview.png') });
  await page.locator('.habit-list').evaluate(el => { el.scrollLeft = 0; });
  await expect(table.getByRole('link', { name: 'Reading' })).toBeInViewport();
  await expect(table.locator('tbody button').first()).toBeInViewport();
});

test('rest day can be undone and the chart steps up with the goal', async ({ page }, info) => {
  await session(page);
  let resting = false;
  const habit = {
    id: 'push', name: 'Push-ups', color: '#62cfca', start: '2026-01-01', kind: 'measure',
    unit: 'reps', frequency: 'daily', strict: true, goal: '30',
  };
  await page.route('**/api/habits/**', route => {
    const req = route.request();
    if (req.method() === 'POST') {
      expect(req.postDataJSON()).toEqual({ date: today, operation: resting ? 'resume' : 'rest' });
      resting = !resting;
      return route.fulfill({ status: 204 });
    }
    const days = Array.from({ length: 365 }, (_, i) => {
      const date = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10);
      if (date > today) return { date, amount: null, goal: null, status: 'off' };
      const goal = date < '2026-12-16' ? 20 : 30;
      if (date === today) return { date, amount: null, goal, status: resting ? 'rest' : 'empty' };
      return { date, amount: goal + i % 11, goal, status: 'done' };
    });
    const recent = days.filter(day => day.date <= today).slice(-30);
    if (req.url().endsWith('/api/habits/')) return route.fulfill({ json: { today, habits: [{ ...habit, days: recent }] } });
    return route.fulfill({ json: { today, habit: { ...habit, days, recent,
      stats: { current: 358, best: 358, completed: 358, rate: 100 } } } });
  });
  await page.goto('/habits');
  const current = page.locator('[aria-current=date]');
  await current.press('Enter');
  await page.getByRole('button', { name: 'Rest day', exact: true }).click();
  await expect(current).toHaveAccessibleName(/Rest day/);
  await page.getByRole('link', { name: 'Push-ups' }).click();
  const chart = page.locator('.habit-chart');
  await expect(chart.locator('path')).toHaveAttribute('d', 'M0 50H20V25H30');
  await expect(page.getByText('Daily goal 20 → 30')).toBeVisible();
  await chart.scrollIntoViewIfNeeded();
  await page.locator('.habit-progress').screenshot({ path: info.outputPath('goal-chart.png') });
  expect(await page.getByRole('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole('button', { name: '2026', exact: true }).click();
  await expect(chart.locator('svg')).toHaveAttribute('viewBox', '0 0 365 100');
  await current.click();
  await expect(page.getByLabel('Amount (reps)')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo rest day' }).click();
  await expect(current).toHaveAccessibleName(/Not logged/);
});
