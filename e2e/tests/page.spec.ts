// PRODUCT.md M3 #2, #3, #4, #5, #6, #23, #30a.
import { expect, test } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { API_URL, T, calc, clean, id, open, resultKind, tile, track, SELECTED, tiles } from './helpers';

const STORES = [
  ['be', 'BE'], ['victory', 'ויקטורי'], ['nitzat', 'ניצת הדובדבן'], ['yummy', 'יאמי'],
  ['shefa', 'שפע ברכת השם'], ['shufersal', 'שופרסל'], ['king', 'קינג סטור'],
];

test('#2 on load: /health once, no /brands call, all 7 stores in brands.json order', async ({ page }) => {
  const health = track(page, '/health');
  const brands = track(page, '/brands');
  await open(page);
  await page.waitForTimeout(1500);
  expect(health.length, '/health calls on load').toBe(1);
  expect(brands.length, 'the store list is built into the page, not fetched').toBe(0);
  expect(new URL(health[0].url()).origin).toBe(new URL(API_URL).origin);
  const all = tiles(page);
  await expect(all).toHaveCount(7);
  for (let i = 0; i < STORES.length; i++) {
    await expect(all.nth(i)).toHaveAttribute('data-store-id', STORES[i][0]);
    expect(clean(await all.nth(i).innerText())).toContain(STORES[i][1]);
  }
  expect(clean(await tile(page, 'be').innerText())).toContain('שופרסל פארם');
});

test('#2 the stores on the page are exactly backend/brands.json, in its order', async ({ page }) => {
  const file = path.resolve(__dirname, '../../backend/brands.json');
  test.skip(!fs.existsSync(file), 'backend/brands.json not found');
  const json = JSON.parse(fs.readFileSync(file, 'utf8')) as { id: string; name: string }[];
  await open(page);
  const all = tiles(page);
  await expect(all).toHaveCount(json.length);
  for (let i = 0; i < json.length; i++) {
    await expect(all.nth(i)).toHaveAttribute('data-store-id', json[i].id);
    expect(clean(await all.nth(i).innerText())).toContain(json[i].name);
  }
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
  expect(hits, 'store names must come only from backend/brands.json').toEqual([]);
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

// ---------------------------------------------------------------- backend asleep (Render free tier)
test('#3a backend asleep: all 7 stores show at once, no placeholders, no waking line until a calculation waits', async ({ page }) => {
  await page.route(`${new URL(API_URL).origin}/**`, () => { /* the backend never answers */ });
  await page.goto('/');
  await expect(tiles(page)).toHaveCount(7, { timeout: 2000 });
  await page.waitForTimeout(3500);
  await expect(id(page, 'waking-line')).toBeHidden(); // nothing on the page is waiting yet
  await calc(page, 'shufersal', '53');
  await expect(id(page, 'waking-line')).toBeVisible({ timeout: 4000 });
  await expect(id(page, 'waking-line')).toHaveText(T.waking);
});

test('#3a fast backend: no waking line', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(3500);
  await expect(id(page, 'waking-line')).toBeHidden();
});
