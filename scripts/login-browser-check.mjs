// Real browser form submission through Caddy and Django. No Google account is used.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const base = new URL(process.env.OPENNOTE_CHECK_URL ?? 'https://localhost').origin;
assert.equal(new URL(base).protocol, 'https:');
const browser = await chromium.launch();
try {
  for (const width of [1440, 360]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      ignoreHTTPSErrors: new URL(base).hostname === 'localhost',
    });
    const page = await context.newPage();
    // Stop before contacting Google. The app's POST, CSRF and redirect are real.
    await page.route('https://accounts.google.com/**', route => route.fulfill({
      status: 200, contentType: 'text/plain', body: 'Google redirect reached',
    }));
    const document = await page.goto(`${base}/login`);
    assert.equal(document.headers()['referrer-policy'], 'same-origin');
    const button = page.getByRole('button', { name: 'Continue with Google' });
    await expect(button).toBeEnabled();
    const pending = page.waitForResponse(response =>
      response.url() === `${base}/_allauth/browser/v1/auth/provider/redirect`);
    await button.click();
    const response = await pending;
    assert.equal(response.status(), 302, 'Browser form must pass CSRF and redirect');
    assert.equal((await response.request().allHeaders()).origin, base);
    assert.equal(response.headers()['referrer-policy'], 'no-referrer');
    const target = new URL(response.headers().location);
    assert.equal(target.origin, 'https://accounts.google.com');
    assert.equal(target.searchParams.get('redirect_uri'), `${base}/accounts/google/login/callback/`);
    assert.equal(target.searchParams.get('scope'), 'openid');
    assert.equal(target.searchParams.get('code_challenge_method'), 'S256');
    assert.ok(target.searchParams.get('state'));
    assert.ok(target.searchParams.get('code_challenge'));
    await expect(page).toHaveURL(/^https:\/\/accounts\.google\.com\//);
    await context.close();
    console.log(`Browser login ${width}px: real form POST passed CSRF; Google redirect verified.`);
  }
} finally {
  await browser.close();
}
