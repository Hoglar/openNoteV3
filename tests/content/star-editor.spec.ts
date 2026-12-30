import { test, expect } from '@playwright/test';
import { example, fixture, editorPreview } from './fixture';

test('import a star template, preserve exercise IDs and edit the original', async ({ page }) => {
  const state = await fixture(page); await page.goto('/easy-work/new');
  await page.getByText('Import a star').click();
  await page.getByLabel('Import star file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await expect(page.getByRole('alert')).toContainText('Invalid JSON');
  await page.getByLabel('Import star file').setInputFiles('public/templates/star-v1.json');
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Integrasjon – små repetisjoner');
  await page.getByRole('button', { name: 'Save star', exact: true }).click();
  await expect(page).toHaveURL('/easy-work/stars/star-new');
  expect(state.stars.at(-1)?.exercises.map(e => e.id)).toEqual(['potens-01', 'potens-02']);
  const edit = page.getByRole('link', { name: 'Edit', exact: true });
  await expect(edit).toBeVisible();
  await page.getByText('More', { exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeVisible();
  await edit.click();
  await page.getByLabel('Title', { exact: true }).fill('Min første stjerne'); await page.getByRole('button', { name: 'Save star', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Min første stjerne' })).toBeVisible();
  expect(state.stars.at(-1)?.exercises[0].id).toBe('potens-01');
});

test('star import measures the UTF-8 size of the exercise list', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new');
  await page.getByText('Import a star').click();
  const exercises = Array.from({ length: 8 }, (_, i) => ({ id: String(i), prompt: 'å'.repeat(9000), answer: '' }));
  const padding = 150_000 - Buffer.byteLength(JSON.stringify(exercises));
  const file = (extra: number) => {
    exercises[0].answer = 'x'.repeat(padding + extra);
    return { name: 'size.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      version: 1, title: 'Size check', theory: 'Theory', exercises,
    })) };
  };
  const input = page.getByLabel('Import star file');
  await input.setInputFiles(file(1));
  await expect(page.getByRole('alert')).toContainText('150 kB');
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('');
  await input.setInputFiles(file(0));
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Size check');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('new star uses the Notes editor and can link from an existing draft', async ({ page }, testInfo) => {
  await fixture(page);
  await page.goto('/easy-work/new');
  await page.getByLabel('Title', { exact: true }).fill('Algebra');
  const theory = page.getByRole('textbox', { name: 'Theory' });
  await theory.fill('**Polynomial** $x^2$');
  await theory.press('Enter');
  await theory.pressSequentially('Second line');
  if (testInfo.project.name === 'desktop') {
    await page.getByRole('button', { name: 'Hide preview' }).click();
    await expect(page.locator('.editor-preview')).toBeHidden();
    await page.getByRole('button', { name: 'Show preview' }).click();
  }
  await editorPreview(page, 'Theory', testInfo.project.name === 'mobile');
  await expect(page.locator('.editor-preview p br')).toHaveCount(1);
  await expect(page.locator('.editor-preview .katex')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('new-star.png') });
  await page.getByRole('button', { name: '+ Link star' }).click();
  const choice = page.getByLabel('Star on my map', { exact: true });
  await choice.selectOption('star-2');
  await choice.selectOption('star-1');
  await page.getByLabel('New star relationship').selectOption('foundation_for');
  await page.getByRole('button', { name: 'Save star' }).click();
  await expect(page.locator('.star-neighbours')).toContainText('Foundation for Integrasjon');
  await expect(page.locator('.reading-content p br')).toHaveCount(1);
  await expect(page.locator('.reading-content .katex')).toBeVisible();
});

test('unlink a preselected star without losing the draft', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new?connect=star-1');
  await page.getByLabel('Title', { exact: true }).fill('Physics');
  await page.getByRole('button', { name: 'Unlink' }).click();
  const request = page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/api/stars/'));
  await page.getByRole('button', { name: 'Save star' }).click();
  expect((await request).postDataJSON()).toEqual({ title: 'Physics', theory: '', exercises: [] });
});

test('create a connected topic with just a title', async ({ page }, testInfo) => {
  await fixture(page);
  await page.goto('/easy-work/stars/star-1');
  const create = page.getByRole('link', { name: 'New connected star' });
  const connect = page.getByRole('button', { name: 'Connect', exact: true });
  await connect.press('Enter');
  await create.press('Enter');
  await expect(page.getByLabel('Star on my map', { exact: true })).toHaveValue('star-1');
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/easy-work/stars/star-1');
  await connect.click();
  await create.click();
  const titleInput = page.getByLabel('Title', { exact: true });
  await titleInput.fill('Matte');
  await titleInput.press('Tab');
  await expect(page.getByLabel('New star relationship')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Star on my map', { exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Unlink' })).toBeFocused();
  await expect(page.locator('.star-target span')).toHaveText('Integrasjon');
  await titleInput.fill('M'.repeat(120));
  const origin = page.locator('.star-origin');
  expect(await origin.evaluate(el => el.clientHeight <= 44 && el.scrollWidth <= el.clientWidth)).toBe(true);
  await titleInput.fill('Matte');
  await page.screenshot({ path: testInfo.outputPath('editor.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const title = page.getByLabel('Title', { exact: true });
  const bounds = await title.boundingBox();
  await expect(page.getByRole('textbox', { name: 'Theory' })).toBeVisible();
  expect(await title.boundingBox()).toEqual(bounds);
  await expect(page.getByRole('button', { name: 'Add exercise' })).toBeVisible();
  await page.getByRole('button', { name: 'Save star' }).click();
  await expect(page.getByRole('heading', { name: 'Matte' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Integrasjon' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Theory|Practice/ })).toHaveCount(0);
});

test('exercise rows keep save visible and validate hidden prompts', async ({ page }, testInfo) => {
  const state = await fixture(page);
  await page.goto('/easy-work/stars/star-1');
  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const question = page.getByRole('textbox', { name: 'Question' });
  await expect(question).toBeFocused();
  const save = page.getByRole('button', { name: 'Save star' });
  await expect(save).toBeInViewport({ ratio: 1 });
  const views = page.getByRole('group', { name: 'Exercise view' });
  const preview = views.getByRole('button', { name: 'Preview' });
  await expect(page.locator('textarea:visible')).toHaveCount(1);
  await preview.click();
  await save.click();
  await expect(question).toBeFocused();
  await page.getByRole('button', { name: '3. New exercise' }).click();
  await save.click();
  await expect(question).toBeFocused();
  await question.fill('Find\n$x^2$');
  await page.screenshot({ path: testInfo.outputPath('question.png') });
  await views.getByRole('button', { name: 'Answer' }).press('Enter');
  await expect(question).toBeHidden();
  await page.getByRole('textbox', { name: 'Answer (optional)' }).fill('**Result**\n$x^2$');
  await preview.click();
  await expect(page.locator('.exercise-fields .katex')).toHaveCount(2);
  await expect(page.locator('.exercise-preview p br')).toHaveCount(2);
  await expect(page.locator('.exercise-fields strong')).toHaveText('Result');
  await page.screenshot({ path: testInfo.outputPath('exercise-preview.png') });
  await expect(page.locator('.exercise-fields .field-label')).toHaveText(['Question', 'Answer']);
  await expect(page.getByRole('link', { name: 'Cancel' })).toBeInViewport({ ratio: 1 });
  await views.getByRole('button', { name: 'Question' }).click();
  await expect(question).toHaveValue('Find\n$x^2$');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await save.click();
  await expect(page.getByRole('heading', { name: 'Integrasjon' })).toBeVisible();
  expect(state.stars[0].exercises[2].prompt).toBe('Find\n$x^2$');
  expect(state.stars[0].exercises[2].answer).toBe('**Result**\n$x^2$');
});

test('star draft survives reload in its own account and is cleared on save', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new');
  const title = page.getByLabel('Title', { exact: true });
  await title.fill('Private draft');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('textbox', { name: 'Question' }).fill('Compute $x^2$');
  await page.route('**/api/auth/session/', route => route.fulfill({ json: {
    user: { id: 'other', displayName: 'Other', needsDisplayName: false }, csrfToken: 'other', providers: [],
  } }));
  await page.reload();
  await expect(title).toHaveValue('');
  await page.unroute('**/api/auth/session/');
  await page.reload();
  await expect(title).toHaveValue('Private draft');
  await expect(page.locator('.exercise-summary .katex')).toBeVisible();
  await expect(page.locator('.exercise-summary')).not.toContainText('$');
  await page.getByRole('button', { name: 'Save star' }).click();
  await expect(page).toHaveURL('/easy-work/stars/star-new');
  await page.goto('/easy-work/new');
  await expect(title).toHaveValue('');
});

test('slow star save locks input and failed save keeps the draft', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new');
  const title = page.getByLabel('Title', { exact: true });
  await title.fill('Keep this');
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/stars/', async route => {
    await wait;
    await route.fulfill({ status: 503, json: { detail: 'Try again' } });
  }, { times: 1 });
  await page.getByRole('button', { name: 'Save star' }).click();
  await expect(page.locator('.star-form')).toHaveAttribute('inert', '');
  await title.evaluate(el => el.focus());
  await expect(title).not.toBeFocused();
  release();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(title).toHaveValue('Keep this');
  await title.fill('Keep this too');
  await page.reload();
  await expect(title).toHaveValue('Keep this too');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/easy-work');
  await page.goto('/easy-work/new');
  await expect(title).toHaveValue('');
});

test('a late save cannot clear a newer star draft or navigate away', async ({ page }) => {
  await fixture(page);
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/stars/', async route => {
    await wait;
    await route.fulfill({ json: { ...example, title: 'First star' }, status: 201 });
  }, { times: 1 });
  await page.goto('/easy-work/new');
  const title = page.getByLabel('Title', { exact: true });
  await title.fill('First star');
  await Promise.all([
    page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/api/stars/')),
    page.getByRole('button', { name: 'Save star' }).click(),
  ]);
  await Promise.all([
    page.waitForEvent('dialog').then(dialog => dialog.accept()),
    page.getByRole('link', { name: 'Easy Work', exact: true }).click(),
  ]);
  await page.getByRole('link', { name: 'New star', exact: true }).click();
  await title.fill('Second star');
  const unexpected: string[] = [];
  page.on('dialog', async dialog => {
    if (dialog.type() === 'beforeunload') await dialog.accept();
    else { unexpected.push(dialog.message()); await dialog.dismiss(); }
  });
  const finished = page.waitForEvent('requestfinished', r => r.method() === 'POST' && r.url().endsWith('/api/stars/'));
  release();
  await finished;
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page).toHaveURL('/easy-work/new');
  expect(unexpected).toEqual([]);
  await page.reload();
  await expect(title).toHaveValue('Second star');
});
