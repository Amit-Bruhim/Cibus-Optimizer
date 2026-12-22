// PRODUCT.md M3 #2, #3, #4, #5, #6, #23, #30a.
import { expect, test } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { API_URL, T, calc, clean, id, open, resultKind, tile, track, SELECTED, tiles } from './helpers';

const STORES = [
  ['be', 'BE'], ['victory', 'ויקטורי'], ['nitzat', 'ניצת הדובדבן'], ['yummy', 'יאמי'],
  ['shefa', 'שפע ברכת השם'], ['shufersal', 'שופרסל'], ['king', 'קינג סטור'],
];

test('#2 on load: /health once, /brands once, all 7 stores in API order', async ({ page }) => {
  const health = track(page, '/health');
  const brands = track(page, '/brands');
  await open(page);
  await page.waitForTimeout(1500);
  expect(health.length, '/health calls on load').toBe(1);
  expect(brands.length, '/brands calls on load').toBe(1);
  expect(new URL(health[0].url()).origin).toBe(new URL(API_URL).origin);
  const all = tiles(page);
  await expect(all).toHaveCount(7);
  for (let i = 0; i < STORES.length; i++) {
    await expect(all.nth(i)).toHaveAttribute('data-store-id', STORES[i][0]);
    expect(clean(await all.nth(i).innerText())).toContain(STORES[i][1]);
  }
  expect(clean(await tile(page, 'be').innerText())).toContain('שופרסל פארם');
});

test('#2 stores come from /brands: a fake store list is rendered and used', async ({ page }) => {
  await page.route('**/brands', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({
        success: true,
        data: [
          { id: 'qa-store', name: 'חנות בדיקה', subtitle: null, icon: 'gift', color: '#123456', cards: [7, 70] },
          { id: 'shufersal', name: 'שופרסל', subtitle: null, icon: 'shopping-cart', color: '#1D4ED8', cards: [15, 20, 30, 40, 50, 100, 200] },
        ],
      }),
    }),
  );
  const optimize = track(page, '/optimize');
  await page.route('**/optimize', (route) =>
    route.request().method() === 'OPTIONS'
      ? route.continue()
      : route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: JSON.stringify({
            success: true,
            data: { status: 'ok', brand: 'qa-store', amount: 77, cards: [{ value: 70, count: 1 }, { value: 7, count: 1 }], used: 77, wasted: 0, numCards: 2, minCard: 7 },
          }),
        }),
  );
  await page.goto('/');
  await expect(tiles(page)).toHaveCount(2);
  expect(clean(await tile(page, 'qa-store').innerText())).toContain('חנות בדיקה');
  await calc(page, 'qa-store', '77');
  await expect(id(page, 'result-ok')).toBeVisible();
  expect(clean(await id(page, 'result-heading').innerText())).toBe('מה לקנות בחנות בדיקה');
  expect(optimize[0].postDataJSON()).toEqual({ brand: 'qa-store', amount: 77 });
});

test('#2 no store name hard-coded in frontend/src', async () => {
  const src = path.resolve(__dirname, '../../frontend/src');
  test.skip(!fs.existsSync(src), 'frontend/src not found');
  const hits: string[] = [];
  const walk = (dir: string) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(jsx?|tsx?|json|css|html)$/.test(f.name) && !/\.test\.[jt]sx?$/.test(f.name)) { // app code, not unit tests
        const text = fs.readFileSync(p, 'utf8');
        for (const [, name] of STORES.slice(1)) if (text.includes(name)) hits.push(`${path.relative(src, p)}: ${name}`);
        if (text.includes('שופרסל פארם')) hits.push(`${path.relative(src, p)}: שופרסל פארם`);
      }
    }
  };
  walk(src);
  expect(hits, 'store names must come only from /brands').toEqual([]);
});

test('#3 /brands fails -> error + נסו שוב; retry loads the stores', async ({ page }) => {
  let fail = true;
  const brands = track(page, '/brands');
  await page.route('**/brands', (route) => (fail ? route.abort('failed') : route.continue()));
  await page.goto('/');
  await expect(id(page, 'stores-load-error')).toBeVisible();
  expect(clean(await id(page, 'stores-load-error').innerText())).toContain(T.errStores);
  await expect(id(page, 'stores-retry')).toHaveText(T.retry);
  await expect(tiles(page)).toHaveCount(0);
  fail = false;
  await id(page, 'stores-retry').click();
  await expect(tiles(page)).toHaveCount(7);
  await expect(id(page, 'stores-load-error')).toBeHidden();
  expect(brands.length).toBe(2);
});

test('#3 /brands returns HTTP 500 -> same error state', async ({ page }) => {
  await page.route('**/brands', (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ success: false, error: T.errServer }) }));
  await page.goto('/');
  await expect(id(page, 'stores-load-error')).toBeVisible();
  await expect(id(page, 'stores-retry')).toBeVisible();
});

test('#4 no store selected on load; one highlight that moves', async ({ page }) => {
  await open(page);
  const selected = page.locator(SELECTED);
  await expect(selected).toHaveCount(0);
  await tile(page, 'victory').click();
  await expect(selected).toHaveCount(1);
  await expect(tile(page, 'victory')).toHaveAttribute('data-selected', 'true');
  await tile(page, 'king').click();
  await expect(selected).toHaveCount(1);
  await expect(tile(page, 'king')).toHaveAttribute('data-selected', 'true');
  await expect(tile(page, 'victory')).toHaveAttribute('data-selected', 'false');
  await tile(page, 'king').click(); // tapping the selected tile again keeps one selected
  await expect(selected).toHaveCount(1);
});

test('#5 amount field has inputmode=decimal', async ({ page }) => {
  await open(page);
  await expect(id(page, 'amount-input')).toHaveAttribute('inputmode', 'decimal');
});

test('#6 no quick amount chips', async ({ page }) => {
  await open(page);
  for (const chip of ['₪50', '₪100', '₪200']) {
    await expect(page.getByRole('button', { name: chip, exact: true })).toHaveCount(0);
  }
  // stores are 7 radios; the only buttons on the empty page are חשב and איפוס
  await expect(page.getByRole('radio')).toHaveCount(7);
  await expect(page.getByRole('button')).toHaveCount(2);
});

test('#23 #30a headline, subtitle, tab title; no Cibus logo, no footer', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle(T.title);
  await expect(id(page, 'page-title')).toHaveText(T.title);
  await expect(id(page, 'page-subtitle')).toHaveText(T.subtitle);
  await expect(page.locator('footer')).toHaveCount(0);
  await expect(page.locator('img[src*="cibus" i], img[alt*="cibus" i], img[alt*="סיבוס"], svg[aria-label*="cibus" i]')).toHaveCount(0);
  const body = await page.locator('body').innerText();
  expect(body).not.toMatch(/cibus/i);
  expect(await page.locator('html').getAttribute('dir')).toBe('rtl');
  expect(await page.locator('html').getAttribute('lang')).toBe('he');
  expect(await resultKind(page)).toBe('result-empty');
  expect(clean(await id(page, 'result-empty').innerText())).toContain(T.emptyHeading);
  expect(clean(await id(page, 'result-empty').innerText())).toContain(T.emptyHint);
});

// ---------------------------------------------------------------- #3a waking line during a slow /brands
async function holdBrands(page: import('@playwright/test').Page) {
  const held: import('@playwright/test').Route[] = [];
  await page.route('**/brands', (r) => { held.push(r); });
  return held;
}

test('#3a slow /brands: waking line hidden before 3 s, shown under the buttons after, gone when stores appear', async ({ page }) => {
  const held = await holdBrands(page);
  await page.goto('/');
  await expect.poll(() => held.length).toBe(1);
  const start = Date.now();
  await page.waitForTimeout(2300);
  await expect(id(page, 'waking-line')).toBeHidden();
  await expect(id(page, 'waking-line')).toBeVisible({ timeout: 2500 });
  expect(Date.now() - start).toBeGreaterThanOrEqual(2900);
  await expect(id(page, 'waking-line')).toHaveText(T.waking);
  await expect(id(page, 'waking-line')).toHaveCount(1); // one line, the existing one (#3a)
  // in its usual place under the חשב / איפוס row
  const btn = (await id(page, 'calc-button').boundingBox())!;
  const line = (await id(page, 'waking-line').boundingBox())!;
  expect(line.y).toBeGreaterThanOrEqual(btn.y + btn.height - 1);
  // placeholder tiles stay visible
  await expect(id(page, 'store-list')).toHaveAttribute('data-status', 'loading');
  expect(await id(page, 'store-skeleton').count()).toBeGreaterThan(0);
  await held[0].continue();
  await expect(tiles(page)).toHaveCount(7);
  await expect(id(page, 'waking-line')).toBeHidden();
});

test('#3a slow /brands that fails: the line disappears when the load error appears; retry shows it again', async ({ page }) => {
  const held = await holdBrands(page);
  await page.goto('/');
  await expect(id(page, 'waking-line')).toBeVisible({ timeout: 5000 });
  await held[0].abort('failed');
  await expect(id(page, 'stores-load-error')).toBeVisible();
  await expect(id(page, 'waking-line')).toBeHidden();
  await id(page, 'stores-retry').click();
  await expect.poll(() => held.length).toBe(2);
  await page.waitForTimeout(2300);
  await expect(id(page, 'waking-line')).toBeHidden();
  await expect(id(page, 'waking-line')).toBeVisible({ timeout: 2500 });
  await held[1].continue();
  await expect(tiles(page)).toHaveCount(7);
  await expect(id(page, 'waking-line')).toBeHidden();
});

test('#3a fast /brands: no waking line', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(3500);
  await expect(id(page, 'waking-line')).toBeHidden();
});

// PRODUCT.md 6.5 (dana, 2026-12-22): reset does not cancel the store load; its waking line stays.
test('#3a / 6.5 reset at 1 s of a slow store load: the line still appears at 3 s', async ({ page }) => {
  const held = await holdBrands(page);
  await page.goto('/');
  await expect.poll(() => held.length).toBe(1);
  const start = Date.now();
  await page.waitForTimeout(1000);
  await id(page, 'reset-button').click();
  await expect(id(page, 'store-list')).toHaveAttribute('data-status', 'loading');
  expect(await id(page, 'store-skeleton').count()).toBeGreaterThan(0);
  await page.waitForTimeout(Math.max(0, 2300 - (Date.now() - start)));
  await expect(id(page, 'waking-line')).toBeHidden();
  await expect(id(page, 'waking-line')).toBeVisible({ timeout: 2500 });
  expect(Date.now() - start).toBeGreaterThanOrEqual(2900);
  await held[0].continue();
  await expect(tiles(page)).toHaveCount(7);
  await expect(id(page, 'waking-line')).toBeHidden();
});

test('#3a / 6.5 reset at 4 s of a slow store load: the line stays visible', async ({ page }) => {
  const held = await holdBrands(page);
  await page.goto('/');
  await expect(id(page, 'waking-line')).toBeVisible({ timeout: 5000 });
  await page.waitForTimeout(500);
  await id(page, 'reset-button').click();
  await page.waitForTimeout(300);
  await expect(id(page, 'waking-line')).toBeVisible();
  await expect(id(page, 'waking-line')).toHaveText(T.waking);
  await expect(id(page, 'store-list')).toHaveAttribute('data-status', 'loading');
  await page.waitForTimeout(1500);
  await expect(id(page, 'waking-line')).toBeVisible();
  await held[0].continue();
  await expect(tiles(page)).toHaveCount(7);
  await expect(id(page, 'waking-line')).toBeHidden();
});

test('#3 /brands with no answer for 90 s -> load error + נסו שוב, waking line gone', async ({ page }) => {
  await page.clock.install();
  await page.route('**/brands', () => { /* never answer */ });
  await page.goto('/');
  await page.clock.fastForward('00:04');
  await expect(id(page, 'waking-line')).toBeVisible();
  await page.clock.fastForward('01:25'); // 89 s
  await expect(id(page, 'stores-load-error')).toBeHidden();
  await expect(id(page, 'store-list')).toHaveAttribute('data-status', 'loading');
  await page.clock.fastForward('00:02'); // 91 s
  await expect(id(page, 'stores-load-error')).toBeVisible();
  expect(clean(await id(page, 'stores-load-error').innerText())).toContain(T.errStores);
  await expect(id(page, 'stores-retry')).toBeVisible();
  await expect(id(page, 'waking-line')).toBeHidden();
});
