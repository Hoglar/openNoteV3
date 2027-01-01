// Run after npm run build. Only load the local build, with synthetic API responses.
import { chromium, expect } from '@playwright/test';
import { preview } from 'vite';

const owner = { id: 'demo', displayName: 'Ada', needsDisplayName: false };
const today = '2027-01-01';
const rows = n => Array.from({ length: n }, (_, i) => ({ id: String(i), title: 'Example ' + i, owner }));
const list = results => ({ results, count: results.length, previous: null, next: null });
const days = rows(30).map((_, i) => ({
  date: new Date(Date.UTC(2027, 0, i - 28)).toISOString().slice(0, 10),
  status: i % 2 ? 'done' : 'empty', amount: null,
}));
const fixtures = {
  '/api/auth/session/': { user: owner, csrfToken: 'demo', providers: [] },
  '/api/notes/': list(rows(20).map(n => ({ ...n, tags: ['topic'], excerpt: 'Example '.repeat(24),
    view_count: 1, updated_at: today }))),
  '/api/notes/topics/': [],
  '/api/books/': list(rows(20).map(b => ({ ...b, author: 'Demo', pages: 120, isbn: '' }))),
  '/api/map/': { owner, connections: [], entries: rows(50).map((star, i) =>
    ({ star, x: 5 + i % 10 * 10, y: 10 + Math.floor(i / 10) * 20 })) },
  '/api/stars/': list([]),
  '/api/map-owners/': list([]),
  '/api/todos/': list(rows(20).map(t => ({ ...t, checked: false, completed: false, subtasks: [] }))),
  '/api/habits/': { today, habits: rows(10).map(h => ({ ...h, name: h.title, color: '#62cfca',
    frequency: 'daily', kind: 'check', days })) },
};

const screens = [
  ['/notes', '.note-card', 20], ['/easy-work', '.sky-star', 50], ['/books/explore', '.book-card', 20],
  ['/todo', '.todo-list li', 20], ['/habits', '.habit-cell', 300], ['/notes/new', '.editor-preview .katex', 100],
];

async function sample(browser, base, [path, selector, count]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const faults = [];
  page.on('pageerror', e => faults.push(e.message));
  await page.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== base) return route.abort();
    if (url.pathname.startsWith('/api/traffic/')) return route.fulfill({ status: 204 });
    if (/^\/api\/books\/\d+\/cover\/$/.test(url.pathname)) return route.fulfill({ json: { coverId: null } });
    if (url.pathname in fixtures) return route.fulfill({ json: fixtures[url.pathname] });
    if (req.method() !== 'GET' || url.pathname.startsWith('/api/')) {
      faults.push(url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(base + path);
  const editor = path === '/notes/new';
  const input = page.getByLabel('Note text', { exact: true });
  if (editor) await input.fill('Algebra $x^2$\n\n'.repeat(100));
  await expect(page.locator(selector)).toHaveCount(count);
  await page.evaluate(() => document.fonts.ready);
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  const nodes = await page.locator('*').count();
  let timings = [];
  if (editor) {
    await input.evaluate(el => {
      window.samples = [];
      el.addEventListener('keydown', event => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          window.samples.push(performance.now() - event.timeStamp);
        }));
      });
    });
    await input.pressSequentially('integration'.repeat(5), { delay: 45 });
    await page.waitForFunction(() => window.samples.length === 55);
    timings = await page.evaluate(() => window.samples);
  }
  await page.close();
  if (faults.length) throw new Error(faults.join(', '));
  return { heap: usedSize / 1048576, nodes, timings };
}

const percentile = (values, fraction) => values.sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
const server = await preview({ preview: { host: '127.0.0.1', port: 4281, strictPort: true } });
try {
  const browser = await chromium.launch();
  try {
    console.log('Chromium', browser.version());
    for (const screen of screens) {
      const runs = [];
      for (let i = 0; i < 3; i++) runs.push(await sample(browser, 'http://127.0.0.1:4281', screen));
      const timings = runs.flatMap(r => r.timings);
      console.log(screen[0], 'heap MiB', percentile(runs.map(r => r.heap), .5).toFixed(2),
        'elements', percentile(runs.map(r => r.nodes), .5));
      if (timings.length) console.log('keydown to second frame p95 ms', percentile(timings, .95).toFixed(1));
    }
  } finally { await browser.close(); }
} finally { await server.close(); }
