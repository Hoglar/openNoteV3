import { expect, test, type Page } from '@playwright/test';

async function session(page: Page, signedIn = true) {
  await page.route('**/api/traffic/**', route => route.fulfill({ status: 204 }));
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    user: signedIn ? { id: 'ada', displayName: 'Ada', needsDisplayName: false } : null,
    providers: [], csrfToken: 'todo-test',
  } }));
}

test('Todo is linked from the sidebar and never fetches tasks for guests', async ({ page }) => {
  await session(page, false);
  let requests = 0;
  await page.route('**/api/todos/**', route => { requests++; return route.abort(); });
  await page.goto('/');
  await page.getByRole('link', { name: 'Todo', exact: true }).click();
  await expect(page).toHaveTitle('Todo · openNote');
  await expect(page.getByRole('link', { name: 'Todo', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'Sign in to use Todo' }).click();
  await expect(page).toHaveURL('/login');
  expect(requests).toBe(0);
});

test('private task creation, retry, edit, completion, reopening and deletion', async ({ page }) => {
  await session(page);
  type Task = { id: string; title: string; completed: boolean; checked: boolean };
  let tasks: Task[] = [];
  let fail = true;
  await page.route('**/api/todos/**', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'GET') {
      const results = tasks.filter(task => task.completed === (url.searchParams.get('status') === 'completed'));
      return route.fulfill({ json: { count: results.length, next: null, previous: null, results } });
    }
    expect(req.headers()['x-csrftoken']).toBe('todo-test');
    if (fail) { fail = false; return route.fulfill({ status: 503 }); }
    if (url.pathname === '/api/todos/complete/') {
      expect(req.postDataJSON().ids).toEqual(['1']);
      tasks[0].completed = true;
      return route.fulfill({ status: 204 });
    }
    if (req.method() === 'POST') {
      tasks.unshift({ id: '1', completed: false, checked: false, ...req.postDataJSON() });
      return route.fulfill({ status: 201, json: tasks[0] });
    }
    expect(url.pathname).toBe('/api/todos/1/');
    if (req.method() === 'PATCH') {
      Object.assign(tasks[0], req.postDataJSON());
      if (!tasks[0].checked) tasks[0].completed = false;
      return route.fulfill({ json: tasks[0] });
    }
    tasks = [];
    return route.fulfill({ status: 204 });
  });

  await page.goto('/todo');
  const input = page.getByRole('textbox', { name: 'New task' });
  await input.fill('   ');
  await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
  await input.fill('Review Fourier series');
  await input.press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(input).toHaveValue('Review Fourier series');
  await input.press('Enter');
  await expect(page.getByRole('checkbox', { name: 'Review Fourier series' })).toBeVisible();
  await expect(input).toHaveValue('');
  await page.reload();
  await page.getByRole('button', { name: 'Edit Review Fourier series' }).click();
  const editor = page.getByRole('textbox', { name: 'Edit task' });
  await editor.fill('x'.repeat(240));
  fail = true;
  await editor.press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(editor).toHaveValue('x'.repeat(240));
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'x'.repeat(240) })).toBeVisible();
  expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole('checkbox').click();
  await expect(page.getByRole('button', { name: 'Move to Completed (1)' })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('checkbox')).toBeChecked();
  await expect(page.locator('.todo-list label span')).toHaveCSS('text-decoration-line', 'line-through');
  await page.getByRole('button', { name: 'Move to Completed (1)' }).click();
  await expect(page.getByText(/No open tasks/)).toBeVisible();
  await page.getByRole('button', { name: 'Completed' }).click();
  await expect(page.getByRole('checkbox')).toBeChecked();
  await page.getByRole('checkbox').click();
  await expect(page.getByText(/Tasks you finish/)).toBeVisible();
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.getByRole('checkbox')).toBeVisible();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: /^Delete / }).click();
  await expect(page.getByText(/No open tasks/)).toBeVisible();
});

test('Todo moves back from the last page after finishing its only task', async ({ page }, testInfo) => {
  await session(page);
  const titles = ['Review Fourier series', 'Practice integration by parts', 'Write notes on recursion'];
  let count = 21;
  await page.route('**/api/todos/**', route => {
    const request = route.request();
    if (request.method() === 'PATCH') {
      return route.fulfill({ json: { id: '21', title: 'Last task', checked: true, completed: false } });
    }
    if (request.method() === 'POST') {
      expect(request.postDataJSON().ids).toEqual(['21']);
      count--;
      return route.fulfill({ status: 204 });
    }
    const second = new URL(request.url()).searchParams.get('page') === '2';
    if (second && count === 20) return route.fulfill({ status: 404 });
    const results = second ? [{ id: '21', title: 'Last task', checked: false, completed: false }] :
      Array.from({ length: 20 }, (_, i) => ({ id: String(i + 1), title: titles[i] ?? 'Task ' + (i + 1), checked: false, completed: false }));
    return route.fulfill({ json: { count, next: !second && count > 20 ? 'next' : null,
      previous: second ? 'previous' : null, results } });
  });
  await page.goto('/todo');
  await expect(page.getByRole('checkbox')).toHaveCount(20);
  await page.screenshot({ path: testInfo.outputPath('todo.png') });
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Last task' }).click();
  await page.getByRole('button', { name: 'Move to Completed (1)' }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(20);
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toHaveCount(0);
});

test('Todo rolls back a failed check and lets several rows finish together', async ({ page }) => {
  await session(page);
  let fail = true;
  const tasks = ['First', 'Second'].map((title, i) => ({ id: String(i), title, checked: false, completed: false }));
  await page.route('**/api/todos/**', route => {
    const req = route.request();
    if (req.method() === 'PATCH') {
      if (fail) { fail = false; return route.fulfill({ status: 503 }); }
      const task = tasks[Number(new URL(req.url()).pathname.split('/')[3])];
      task.checked = req.postDataJSON().checked;
      return route.fulfill({ json: task });
    }
    if (req.method() === 'POST') {
      expect(req.postDataJSON().ids).toEqual(['0', '1']);
      tasks.forEach(task => { task.completed = task.checked; });
      return route.fulfill({ status: 204 });
    }
    const results = tasks.filter(task => !task.completed);
    return route.fulfill({ json: { results, count: results.length, previous: null, next: null } });
  });
  await page.goto('/todo');
  const first = page.getByRole('checkbox', { name: 'First' });
  await page.getByText('First', { exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(first).not.toBeChecked();
  await first.click();
  await page.getByRole('checkbox', { name: 'Second' }).click();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(2);
  await first.click();
  await expect(page.getByRole('button', { name: 'Move to Completed (1)' })).toBeEnabled();
  await first.click();
  await page.getByRole('button', { name: 'Move to Completed (2)' }).click();
  await expect(page.getByText(/No open tasks/)).toBeVisible();
});

test('private priorities support dragging, arrows and direct entry without changing checkmarks', async ({ page }, testInfo) => {
  await session(page);
  const tasks = ['Alpha', 'Bravo', 'Charlie'].map((title, i) => ({
    id: String(i), title, checked: i === 1, completed: false,
  }));
  let fail = false;
  await page.route('**/api/todos/**', route => {
    const req = route.request();
    if (req.method() === 'GET') {
      return route.fulfill({ json: { count: tasks.length, results: tasks, previous: null, next: null } });
    }
    expect(req.headers()['x-csrftoken']).toBe('todo-test');
    if (fail) return route.fulfill({ status: 503 });
    const match = new URL(req.url()).pathname.match(/^\/api\/todos\/(\d+)\/move\/$/);
    const source = tasks.findIndex(task => task.id === match?.[1]);
    expect(source).toBeGreaterThanOrEqual(0);
    const [task] = tasks.splice(source, 1);
    tasks.splice(req.postDataJSON().priority - 1, 0, task);
    return route.fulfill({ status: 204 });
  });
  await page.goto('/todo');
  const handle = (name: string) => page.getByRole('button', { name: 'Priority ' + name, exact: true });
  await expect(handle('3 for Charlie')).toBeVisible();
  if (testInfo.project.name === 'mobile') {
    const cdp = await page.context().newCDPSession(page);
    const start = (await handle('3 for Charlie').boundingBox())!;
    const end = (await handle('1 for Alpha').boundingBox())!;
    for (const [type, rect] of [['touchStart', start], ['touchMove', end]] as const) {
      await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: rect.x + 15, y: rect.y + 16 }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    const row = page.locator('.todo-list li').filter({ hasText: 'Charlie' });
    const start = (await row.getByText('Charlie', { exact: true }).boundingBox())!;
    const end = (await handle('1 for Alpha').boundingBox())!;
    await page.mouse.move(start.x + 10, start.y + 10);
    await page.mouse.down();
    await page.mouse.move(start.x + 10, end.y + 10, { steps: 5 });
    await expect(row).toHaveClass(/todo-dragging/);
    await expect.poll(async () => (await row.boundingBox())!.y).toBeLessThan(start.y - 50);
    await page.mouse.up();
    await expect(handle('1 for Charlie')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Charlie' })).not.toBeChecked();
    await handle('1 for Charlie').dragTo(handle('3 for Bravo'));
    await expect(handle('3 for Charlie')).toBeVisible();
    await row.dragTo(handle('1 for Alpha'), { sourcePosition: { x: 150, y: 4 } });
  }
  await expect(handle('1 for Charlie')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Bravo' })).toBeChecked();
  await page.reload();
  await handle('1 for Charlie').press('ArrowDown');
  await expect(handle('2 for Charlie')).toBeFocused();
  await handle('3 for Bravo').click();
  await page.getByRole('spinbutton', { name: 'Set priority' }).fill('1');
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(handle('1 for Bravo')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Bravo' })).toBeChecked();
  fail = true;
  await handle('1 for Bravo').press('ArrowDown');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(handle('1 for Bravo')).toBeVisible();
  expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('subtasks keep separate progress after reload and can be edited and removed', async ({ page }, testInfo) => {
  await session(page);
  const task = { id: 'one', title: 'Plan trip', checked: false, completed: false,
    subtasks: [] as { id: number; title: string; checked: boolean }[] };
  await page.route('**/api/todos/**', route => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ json: { count: 1, results: [task], next: null, previous: null } });
    const creating = req.method() === 'POST';
    expect(new URL(req.url()).pathname).toBe('/api/todos/one/subtasks/' + (creating ? '' : '1/'));
    if (creating) task.subtasks.push({ id: 1, checked: false, ...req.postDataJSON() });
    else if (req.method() === 'PATCH') Object.assign(task.subtasks[0], req.postDataJSON());
    else task.subtasks.pop();
    return route.fulfill({ json: task });
  });
  await page.goto('/todo');
  const toggle = page.getByRole('button', { name: /Subtasks for Plan trip/ });
  await toggle.press('Enter');
  await page.getByLabel('New subtask').fill('Book train');
  await page.getByLabel('New subtask').press('Enter');
  await page.getByLabel('Book train', { exact: true }).click();
  await expect(toggle).toContainText('1/1');
  await expect(page.getByLabel('Plan trip', { exact: true })).not.toBeChecked();
  await page.reload();
  await toggle.click();
  await expect(page.getByLabel('Book train', { exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Edit subtask Book train' }).click();
  const editor = page.getByLabel('Edit subtask', { exact: true });
  await editor.fill('   ');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await editor.press('Escape');
  await expect(page.getByLabel('Book train', { exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Edit subtask Book train' }).click();
  await editor.fill('  Buy tickets  ');
  await toggle.click();
  await expect(editor).toBeHidden();
  await toggle.click();
  await expect(editor).toHaveValue('  Buy tickets  ');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByLabel('Buy tickets', { exact: true })).toBeChecked();
  expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('subtasks.png') });
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Delete subtask Buy tickets' }).click();
  await expect(page.getByLabel('Buy tickets', { exact: true })).toHaveCount(0);
});
