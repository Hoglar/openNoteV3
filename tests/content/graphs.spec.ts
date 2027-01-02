import { test, expect } from '@playwright/test';
import { parseExpression } from '../../src/shared/graphExpression';
import { editorPreview, fixture } from './fixture';

test('graph arithmetic preserves precedence, radians and explicit multiplication', () => {
  expect(parseExpression('-x^2 + 2^-2')(3)).toBe(-8.75);
  expect(parseExpression('2^3^2')(0)).toBe(512);
  expect(parseExpression('sin(pi/2) + cos(0) + tan(0) + ln(e) + sqrt(abs(-4)) + exp(0)')(0)).toBeCloseTo(6);
  for (const invalid of ['2x', 'sin(', 'pow(1,2)', 'window.alert(1)', 'constructor(x)', '1;2', 'x'.repeat(161)]) {
    expect(() => parseExpression(invalid)).toThrow();
  }
});

test('format a selection and publish a graph from the shared toolbar', async ({ page }, info) => {
  const state = await fixture(page);
  await page.goto('/notes/new');
  await page.getByLabel('Title', { exact: true }).fill('Waves');
  const box = page.getByLabel('Note text', { exact: true });
  await box.fill('A wave');
  await box.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 6));
  await page.getByRole('button', { name: 'Bold' }).press('Enter');
  await expect(box).toHaveValue('A **wave**');
  await expect(box).toBeFocused();
  const help = page.getByRole('button', { name: 'Cheat sheet' });
  await help.click();
  await expect(page.getByText('LaTeX', { exact: true })).toBeVisible();
  await help.click();
  await box.press('Control+End');
  await page.getByRole('button', { name: 'Graph', exact: true }).click();
  const source = await box.inputValue();
  expect(source).toContain('A **wave**\n```graph\nsin(x)\n');
  await editorPreview(page, 'Note text', info.project.name === 'mobile');
  const curves = page.locator('.function-graph path[stroke-width="2"]');
  await expect(curves).toHaveCount(2);
  const first = await curves.first().getAttribute('d');
  await expect(page.locator('.graph-tick').last()).toHaveCSS('white-space', 'nowrap');
  await page.screenshot({ path: info.outputPath('editor-graph.png') });
  await page.getByRole('button', { name: 'Publish note' }).click();
  await expect(page.locator('.reading-content .function-graph')).toBeVisible();
  expect(state.notes[0].body).toBe(source);
  await expect(curves.first()).toHaveAttribute('d', first!);
  await page.getByRole('link', { name: 'Edit note' }).click();
  await expect(box).toHaveValue(source);
});

test('invalid graphs are inert and extra graph blocks remain source text', async ({ page }, info) => {
  await fixture(page);
  await page.goto('/notes/new');
  const block = (text: string) => '```graph\n' + text + '\n```\n';
  await page.getByLabel('Note text', { exact: true }).fill(
    block('alert(1)') + block('sqrt(-1)') + block('1\n2\n3\n4\n5') + block('1/x').repeat(4) + '\n**Still here**\n```js\nsin(x)\n```');
  await editorPreview(page, 'Note text', info.project.name === 'mobile');
  await expect(page.locator('.graph-error')).toHaveCount(3);
  await expect(page.locator('.function-graph')).toHaveCount(3);
  const path = await page.locator('.function-graph path[stroke-width="2"]').first().getAttribute('d');
  expect(path?.match(/M/g)).toHaveLength(2);
  await expect(page.locator('pre .language-graph')).toHaveCount(1);
  await expect(page.locator('pre .language-js')).toHaveText('sin(x)');
  await expect(page.locator('.markdown strong')).toHaveText('Still here');
});

test('star theory, question and answer share graph tools and retain Markdown', async ({ page }) => {
  await fixture(page);
  await page.goto('/easy-work/new');
  await page.getByLabel('Title', { exact: true }).fill('Waves');
  const insert = page.getByRole('button', { name: 'Graph', exact: true });
  await insert.click();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await insert.click();
  const tabs = page.getByRole('group', { name: 'Exercise view' });
  await tabs.getByRole('button', { name: 'Answer' }).click();
  await insert.click();
  await tabs.getByRole('button', { name: 'Preview' }).click();
  await expect(page.locator('.exercise-preview .function-graph')).toHaveCount(2);
  await page.getByRole('button', { name: 'Save star' }).click();
  await expect(page.locator('.reading-content .function-graph')).toBeVisible();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expect(page.locator('.exercise-card .function-graph')).toHaveCount(2);
});

test('toolbar inserts editable examples and respects the text limit', async ({ page }, info) => {
  await fixture(page);
  await page.goto('/notes/new');
  const field = page.getByLabel('Note text', { exact: true });
  const tools = page.getByRole('group', { name: 'Formatting' });
  for (const [name, result] of [['Italic', '*italic*'], ['Heading', '## Heading'], ['List', '- Item'], ['Code', '`code`'], ['Formula', '$x^2$']]) {
    await field.fill('');
    await tools.getByRole('button', { name, exact: true }).click();
    await expect(field).toHaveValue(result);
    await expect(field).toBeFocused();
  }
  await field.press('x');
  await expect(field).toHaveValue('$x$');
  await tools.getByRole('button', { name: 'Cheat sheet' }).click();
  await page.screenshot({ path: info.outputPath('tools.png') });
  expect(await page.getByRole('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await tools.getByRole('button', { name: 'Cheat sheet' }).click();
  await field.evaluate((el: HTMLTextAreaElement) => el.maxLength = 5);
  await field.press('Control+End');
  await tools.getByRole('button', { name: 'Graph' }).click();
  await expect(page.getByRole('alert')).toContainText('character limit');
  await expect(field).toHaveValue('$x$');
});
