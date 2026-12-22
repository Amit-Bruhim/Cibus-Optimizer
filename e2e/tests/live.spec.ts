// PRODUCT.md M4 live smoke (#3, #4, #5, #7, #9, #10) and the cold start (#6, @coldstart).
// Real requests only: no route mocks, no fake clocks. Works against the live URLs
//   E2E_BASE_URL=https://cibus-optimizer.netlify.app E2E_API_URL=https://cibus-optimizer-api.onrender.com
// and, as a rehearsal, against localhost (the backend must then run with
// ALLOWED_ORIGINS=<the frontend origin>, or the #7 test fails by design).
import { APIRequestContext, expect, Page, test } from '@playwright/test';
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
// The waking line is watched from the moment the page opens: on a cold start the store list
// (from /brands) is what waits, not only חשב (see QA.md M4, cold-start gap).
test('@coldstart #6 cold start: שופרסל 53 within 60 s, never more than 3 s without a message', async ({ page }) => {
  test.setTimeout(150_000);
  const GRACE = 3.8; // 3 s timer + polling slack
  const silent: string[] = [];
  let wakingSeen = false;
  const start = Date.now();
  const elapsed = () => (Date.now() - start) / 1000;
  const watch = async (phase: string, phaseStart: number) => {
    const visible = await id(page, 'waking-line').first().isVisible();
    if (visible) wakingSeen = true;
    const inPhase = elapsed() - phaseStart;
    if (!visible && inPhase > GRACE) silent.push(`${phase}: no message at ${inPhase.toFixed(1)} s`);
  };
  await page.goto('/'); // the page pings /health on load, which starts the wake-up
  while ((await tiles(page).count()) < 7) {
    await watch('stores loading', 0);
    expect(elapsed(), 'stores loaded within 60 s').toBeLessThan(60);
    await page.waitForTimeout(250);
  }
  const storesAt = elapsed();
  await calcLive(page, 'shufersal', '53');
  const clickAt = elapsed();
  while (!(await id(page, 'result-ok').isVisible())) {
    await watch('calculating', clickAt);
    expect(elapsed(), 'result within 60 s of opening the page').toBeLessThan(60);
    await page.waitForTimeout(250);
  }
  const total = elapsed();
  test.info().annotations.push({ type: 'timing', description: `stores after ${storesAt.toFixed(1)} s, result after ${total.toFixed(1)} s, waking line seen: ${wakingSeen}` });
  expect(await giftCards(page)).toEqual([{ value: 50, count: 1 }]);
  if (total < 3) throw new Error(`Not a cold start: everything answered within ${total.toFixed(1)} s. Rerun after 15+ minutes of backend idle.`);
  expect(silent, 'waits longer than 3 s with no message').toEqual([]);
  expect(wakingSeen).toBe(true);
});
