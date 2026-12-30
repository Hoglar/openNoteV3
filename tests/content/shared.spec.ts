import { test, expect } from '@playwright/test';
import { fixture, editorPreview } from './fixture';

test('anonymous readers see content and errors, but no editing controls', async ({ page }) => {
  await fixture(page, false); await page.goto('/easy-work/stars/star-1');
  await expect(page.getByRole('heading', { name: 'Integrasjon', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0); await expect(page.getByRole('button', { name: 'Complete and continue' })).toBeDisabled();
  await page.goto('/notes/new'); await expect(page.getByLabel('Title', { exact: true })).toHaveCount(0); await expect(page.getByText('to write and publish.', { exact: false })).toBeVisible();
  await page.route('**/api/stars/missing/', route => route.fulfill({ status: 404, json: {} }));
  await page.goto('/easy-work/stars/missing'); await expect(page.getByRole('alert')).toContainText('may have been deleted');
});

test('lists, map and hidden preview defer math until a visible preview', async ({ page }, info) => {
  await fixture(page);
  const mathLoaded = () => page.evaluate(() => Array.from(document.styleSheets).some(sheet =>
    Array.from(sheet.cssRules).some(rule => rule.cssText.includes('KaTeX_Main'))));
  await page.goto('/easy-work');
  await expect(page.locator('.sky-star')).toHaveCount(2);
  expect(await mathLoaded()).toBe(false);
  await page.getByRole('link', { name: 'Notes', exact: true }).click();
  await page.getByRole('link', { name: 'New note' }).click();
  const mobile = info.project.name === 'mobile';
  if (!mobile) await page.getByRole('button', { name: 'Hide preview' }).click();
  await page.getByLabel('Note text', { exact: true }).fill('$x^2$');
  await expect(page.locator('.editor-preview')).toBeHidden();
  expect(await mathLoaded()).toBe(false);
  if (mobile) await editorPreview(page, 'Note text', true);
  else await page.getByRole('button', { name: 'Show preview' }).click();
  await expect(page.locator('.editor-preview .katex')).toBeVisible();
  expect(await mathLoaded()).toBe(true);
});
