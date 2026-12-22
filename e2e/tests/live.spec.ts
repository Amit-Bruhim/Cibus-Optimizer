// PRODUCT.md M4 live smoke (#3, #4, #5, #7, #9, #10) and the cold start (#6, @coldstart).
// Real requests only: no route mocks, no fake clocks. Works against the live URLs
//   E2E_BASE_URL=https://cibus-optimizer.netlify.app E2E_API_URL=https://cibus-optimizer-api.onrender.com
// and, as a rehearsal, against localhost (the backend must then run with
// ALLOWED_ORIGINS=<the frontend origin>, or the #7 test fails by design).
import { APIRequestContext, expect, Page, Request, test } from '@playwright/test';
import { API_URL, T, clean, giftCards, id, tile, tiles } from './helpers';

const isLocal = (u: string) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(u);
const WAKE_TIMEOUT = 90_000; // Render free tier: 30-50 s wake-up

async function wakeBackend(request: APIRequestContext) {
  const start = Date.now();
  await expect
    .poll(async () => (await request.get(`${API_URL}/health`, { timeout: 60_000 }).catch(() => null))?.status() ?? 0,
      { timeout: WAKE_TIMEOUT, intervals: [2_000] })
    .toBe(200);
  return (Date.now() - start) / 1000;
}

async function openLive(page: Page) {
  await page.goto('/');
  await expect(tiles(page)).toHaveCount(7, { timeout: WAKE_TIMEOUT });
}

async function calcLive(page: Page, store: string, amount: string) {
  await tile(page, store).click();
  await id(page, 'amount-input').fill(amount);
  await id(page, 'calc-button').click();
}

test.describe('@live M4 smoke', () => {
  test.beforeAll(async ({ request }) => {
    const s = await wakeBackend(request);
    console.log(`backend awake after ${s.toFixed(1)} s`);
  });

  test('#3 API /health returns 200', async ({ request }) => {
    const r = await request.get(`${API_URL}/health`);
    expect(r.status()).toBe(200);
    expect(await r.json()).toEqual({ success: true, data: { status: 'ok' } });
    if (!isLocal(API_URL)) expect(API_URL).toMatch(/^https:\/\//);
  });

  test('#4 the site loads over HTTPS and shows all 7 stores', async ({ page, request, baseURL }) => {
    await openLive(page);
    const names = await tiles(page).allInnerTexts();
    for (const n of ['BE', 'ויקטורי', 'ניצת הדובדבן', 'יאמי', 'שפע ברכת השם', 'שופרסל', 'קינג סטור'])
      expect(names.map(clean).some((t) => t.includes(n)), n).toBe(true);
    await expect(page).toHaveTitle(T.title);
    if (!isLocal(baseURL!)) {
      expect(page.url()).toMatch(/^https:\/\//);
      // plain http must redirect to https
      const http = await request.get(baseURL!.replace(/^https:/, 'http:'), { maxRedirects: 0 });
      expect([301, 302, 307, 308]).toContain(http.status());
      expect(http.headers()['location'] ?? '').toMatch(/^https:\/\//);
    }
  });

  test('#5 phone: שופרסל 53 -> 1 × ₪50, בוזבז ₪3', async ({ page }) => {
    await openLive(page);
    await calcLive(page, 'shufersal', '53');
    await expect(id(page, 'result-ok')).toBeVisible({ timeout: 60_000 });
    expect(await giftCards(page)).toEqual([{ value: 50, count: 1 }]);
    const wasted = clean(await id(page, 'summary-wasted').innerText());
    expect(wasted).toContain('בוזבז');
    expect(wasted).toContain('₪3');
  });

  test('#5 phone: יאמי 35 -> below-minimum state', async ({ page }) => {
    await openLive(page);
    await calcLive(page, 'yummy', '35');
    await expect(id(page, 'result-below-min')).toBeVisible({ timeout: 60_000 });
    expect(clean(await id(page, 'below-min-body').innerText())).toBe('הכרטיס הקטן ביותר ביאמי הוא ₪40, ונשארו לך ₪35.');
    await expect(page.locator('[data-testid="gift-card"]')).toHaveCount(0);
  });

  test('#5 phone: empty amount -> יש להזין סכום, no request', async ({ page }) => {
    const sent: string[] = [];
    page.on('request', (r) => { if (new URL(r.url()).pathname === '/optimize') sent.push(r.url()); });
    await openLive(page);
    await tile(page, 'shufersal').click();
    await id(page, 'calc-button').click();
    await expect(id(page, 'amount-error')).toHaveText(T.errEmpty);
    await page.waitForTimeout(500);
    expect(sent).toEqual([]);
  });

  test('#7 CORS: only the site origin is allowed (also on errors and the preflight)', async ({ request, baseURL }) => {
    const site = new URL(baseURL!).origin;
    const post = (origin: string, body: unknown) =>
      request.post(`${API_URL}/optimize`, { headers: { Origin: origin }, data: body });
    const acao = (r: { headers(): Record<string, string> }) => r.headers()['access-control-allow-origin'];

    expect(acao(await post(site, { brand: 'shufersal', amount: 53 }))).toBe(site);
    expect(acao(await post(site, {}))).toBe(site); // 400 is readable by the site
    for (const other of ['https://example.com', site.replace(/^https?:/, (p) => (p === 'https:' ? 'http:' : 'https:')),
      `${site}.evil.com`]) {
      const r = await post(other, { brand: 'shufersal', amount: 53 });
      expect(acao(r), `ACAO for ${other}`).toBeUndefined();
    }
    const pre = (origin: string) => request.fetch(`${API_URL}/optimize`, {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    });
    expect(acao(await pre(site))).toBe(site);
    expect(acao(await pre('https://example.com'))).toBeUndefined();
  });

  test('#9 network: only the site origin and the API; Heebo from the site origin', async ({ page, baseURL }) => {
    const site = new URL(baseURL!).origin;
    const api = new URL(API_URL).origin;
    const foreign: string[] = [];
    const fonts: string[] = [];
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.protocol === 'data:' || u.protocol === 'blob:') return;
      if (u.origin !== site && u.origin !== api) foreign.push(r.url());
      if (r.resourceType() === 'font') fonts.push(r.url());
    });
    await openLive(page);
    await calcLive(page, 'victory', '345');
    await expect(id(page, 'result-ok')).toBeVisible({ timeout: 60_000 });
    await page.waitForLoadState('networkidle');
    expect(foreign, 'requests to other hosts').toEqual([]);
    expect(fonts.length, 'font requests').toBeGreaterThan(0);
    for (const f of fonts) expect(new URL(f).origin, f).toBe(site);
    expect(fonts.some((f) => /heebo/i.test(f)), 'a Heebo font file').toBe(true);
  });

  for (const [store, amount, used, numCards] of [
    ['yummy', 9999, 9990, 27],
    ['king', 10000, 10000, 50],
    ['victory', 345, 345, 4],
  ] as const) {
    test(`#10 awake backend: ${store} ${amount} answers in under 5 s`, async ({ request, baseURL }) => {
      const t0 = Date.now();
      const r = await request.post(`${API_URL}/optimize`, {
        headers: { Origin: new URL(baseURL!).origin },
        data: { brand: store, amount },
        timeout: 30_000,
      });
      const seconds = (Date.now() - t0) / 1000;
      const body = await r.json();
      test.info().annotations.push({ type: 'timing', description: `${store} ${amount}: ${seconds.toFixed(2)} s` });
      expect(r.status()).toBe(200);
      expect(body.data.used).toBe(used);
      expect(body.data.numCards).toBe(numCards);
      expect(seconds, `${store} ${amount} took ${seconds.toFixed(2)} s`).toBeLessThan(5);
    });
  }
});

// Run ONLY after the backend has been idle for over 15 minutes: npm run test:coldstart
// The waking line is watched from the moment the app has rendered: on a cold start the store list
// (from /brands) is what waits, not only חשב (see QA.md M4, cold-start gap).
// The silence clock starts when the app is on screen, not at navigation: before the HTML and the
// bundle arrive no app can show a message (22:30 run: Netlify took ~8 s to deliver the page).
// Whether it was a cold start is judged by the backend's own answer times, not by the total.
test('@coldstart #6 cold start: שופרסל 53 within 60 s, never more than 3 s without a message', async ({ page }) => {
  test.setTimeout(150_000);
  const GRACE = 3.8; // 3 s timer + polling slack
  const silent: string[] = [];
  let wakingSeen = false;
  const api = new URL(API_URL).origin;
  const sentAt = new Map<unknown, number>();
  const apiTimes: string[] = [];
  let slowestApi = 0;
  page.on('request', (r) => { if (new URL(r.url()).origin === api) sentAt.set(r, Date.now()); });
  const done = (r: Request, how: string) => {
    const t0 = sentAt.get(r);
    if (t0 === undefined || r.method() === 'OPTIONS') return;
    const s = (Date.now() - t0) / 1000;
    slowestApi = Math.max(slowestApi, s);
    apiTimes.push(`${new URL(r.url()).pathname} ${how} ${s.toFixed(1)} s`);
  };
  page.on('requestfinished', (r) => done(r, 'ok'));
  page.on('requestfailed', (r) => done(r, 'failed'));

  const start = Date.now();
  const elapsed = () => (Date.now() - start) / 1000;
  await page.goto('/', { waitUntil: 'commit' }); // the page pings /health on load, which starts the wake-up
  await page.waitForFunction(() => (document.getElementById('root')?.childElementCount ?? 0) > 0, null, { timeout: 30_000 });
  const appAt = elapsed();
  const watch = async (phase: string, phaseStart: number, finished: () => Promise<boolean>) => {
    const visible = await id(page, 'waking-line').first().isVisible();
    if (visible) { wakingSeen = true; return; }
    const inPhase = elapsed() - phaseStart;
    // the line hides the moment the answer lands; only count it if the answer is still missing
    if (inPhase > GRACE && !(await finished())) silent.push(`${phase}: no message at ${inPhase.toFixed(1)} s`);
  };
  const storesShown = async () => (await tiles(page).count()) >= 7;
  while (!(await storesShown())) {
    await expect(id(page, 'stores-load-error'), 'store list failed to load').toBeHidden({ timeout: 1 });
    await watch('stores loading', appAt, storesShown);
    expect(elapsed(), 'stores loaded within 60 s').toBeLessThan(60);
    await page.waitForTimeout(250);
  }
  const storesAt = elapsed();
  await calcLive(page, 'shufersal', '53');
  const clickAt = elapsed();
  const resultShown = () => id(page, 'result-ok').isVisible();
  while (!(await resultShown())) {
    await watch('calculating', clickAt, resultShown);
    expect(elapsed(), 'result within 60 s of opening the page').toBeLessThan(60);
    await page.waitForTimeout(250);
  }
  const total = elapsed();
  // dana: record the page's own delivery (before the app can show anything)
  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    return { req: n ? n.requestStart / 1000 : -1, ttfb: n ? n.responseStart / 1000 : -1, fcp: fcp ? fcp.startTime / 1000 : -1 };
  });
  test.info().annotations.push({ type: 'page-load', description: `request sent ${nav.req.toFixed(2)} s, first byte ${nav.ttfb.toFixed(2)} s, first contentful paint ${nav.fcp.toFixed(2)} s` });
  console.log(test.info().annotations.at(-1)!.description);
  test.info().annotations.push({ type: 'timing', description: `app on screen after ${appAt.toFixed(1)} s, stores after ${storesAt.toFixed(1)} s, result after ${total.toFixed(1)} s, waking line seen: ${wakingSeen}; API: ${apiTimes.join(', ')}` });
  console.log(test.info().annotations.at(-1)!.description);
  expect(await giftCards(page)).toEqual([{ value: 50, count: 1 }]);
  if (slowestApi < 3) throw new Error(`Not a cold start: the slowest API answer took ${slowestApi.toFixed(1)} s (${apiTimes.join(', ')}). Rerun after 15+ minutes of backend idle.`);
  expect(silent, 'waits longer than 3 s with no message').toEqual([]);
  expect(wakingSeen).toBe(true);
});
