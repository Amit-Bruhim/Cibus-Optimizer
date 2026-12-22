// Shared E2E helpers (owner: ella). Copy is from docs/PRODUCT.md section 7.
import { expect, Page, Request, Route } from '@playwright/test';

export const API_URL = (process.env.E2E_API_URL ?? 'http://localhost:5001').replace(/\/$/, '');

export const T = {
  title: 'שארית חכמה',
  subtitle: 'יתרת הסיבוס הופכת לכרטיסי מתנה, עם הכי פחות בזבוז',
  calc: 'חשב',
  calcLoading: 'מחשב...',
  reset: 'איפוס',
  waking: 'השרת מתעורר, זה עשוי לקחת עד דקה...',
  emptyHeading: 'כאן יופיעו הכרטיסים לקנייה',
  emptyHint: 'בוחרים חנות, מזינים סכום ולוחצים על חשב',
  noWaste: 'בלי בזבוז',
  belowHeading: 'הכרטיס הקטן ביותר',
  errNoStore: 'יש לבחור חנות',
  errEmpty: 'יש להזין סכום',
  errNaN: 'יש להזין מספר, למשל 53 או 53.5',
  errNotPositive: 'הסכום חייב להיות גדול מ-0',
  errTooLarge: 'הסכום המקסימלי הוא ₪10,000',
  errUnknownStore: 'החנות לא נמצאה. נסו לרענן את הדף.',
  errServer: 'משהו השתבש בחישוב. נסו שוב.',
  errStores: 'לא הצלחנו לטעון את רשימת החנויות',
  retry: 'נסו שוב',
};

// data-testid hooks agreed with alex (frontend/README.md "Test hooks"; QA.md M3 section).
export const id = (page: Page, testId: string) => page.locator(`[data-testid="${testId}"]`);
/** Store tiles (labels) in display order; selection is data-selected="true". */
export const TILES = '[data-testid="store-tile"]';
export const SELECTED = '[data-testid="store-tile"][data-selected="true"]';
export const tiles = (page: Page) => page.locator(TILES);
export const tile = (page: Page, storeId: string) =>
  page.locator(`[data-testid="store-tile"][data-store-id="${storeId}"]`);

/** Text with bidi control marks removed and whitespace collapsed. */
export const clean = (s: string | null) =>
  (s ?? '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();

export async function textOf(page: Page, testId: string) {
  return clean(await id(page, testId).innerText());
}

/** Records every request whose URL path ends with the given API path. */
export function track(page: Page, path: '/optimize' | '/brands' | '/health') {
  const seen: Request[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === path && r.method() !== 'OPTIONS') seen.push(r);
  });
  return seen;
}

export async function open(page: Page) {
  await page.goto('/');
  await expect(tiles(page).first()).toBeVisible();
}

export async function pick(page: Page, storeId: string) {
  await tile(page, storeId).click();
}

export async function fill(page: Page, amount: string) {
  await id(page, 'amount-input').fill(amount);
}

export async function calc(page: Page, storeId: string | null, amount: string | null) {
  if (storeId) await pick(page, storeId);
  if (amount !== null) await fill(page, amount);
  await id(page, 'calc-button').click();
}

/** Visible result kind: exactly one child state of result-area must be present. */
export async function resultKind(page: Page) {
  const kinds = ['result-empty', 'result-ok', 'result-below-min', 'result-server-error'];
  const present: string[] = [];
  for (const k of kinds) if (await id(page, k).isVisible()) present.push(k);
  return present.join(',');
}

/** Gift cards in display order: [{value, count}] read from data-value and the ×n badge. */
export async function giftCards(page: Page) {
  const cards = id(page, 'result-ok').locator('[data-testid="gift-card"]');
  const out: { value: number; count: number }[] = [];
  for (let i = 0; i < (await cards.count()); i++) {
    const c = cards.nth(i);
    const value = Number(await c.getAttribute('data-value'));
    const badge = clean(await c.locator('[data-testid="gift-card-count"]').innerText());
    expect(Number(await c.getAttribute('data-count'))).toBe(Number(badge.slice(1)));
    expect(badge).toMatch(/^×\d+$/);
    out.push({ value, count: Number(badge.slice(1)) });
  }
  return out;
}

/** Holds /optimize requests until release() is called. Returns a controller. */
export async function holdOptimize(page: Page) {
  const held: Route[] = [];
  await page.route('**/optimize', (route) => {
    if (route.request().method() === 'OPTIONS') return route.continue();
    held.push(route);
  });
  return {
    held,
    async waitHeld(n = 1) {
      await expect.poll(() => held.length).toBeGreaterThanOrEqual(n);
    },
    async releaseAll() {
      for (const r of held.splice(0)) await r.continue();
    },
    async fulfillAll(status: number, body: unknown) {
      for (const r of held.splice(0))
        await r.fulfill({
          status,
          contentType: 'application/json',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: JSON.stringify(body),
        });
    },
  };
}

export async function fulfillOptimize(page: Page, status: number, body: unknown) {
  await page.route('**/optimize', (route) =>
    route.request().method() === 'OPTIONS'
      ? route.continue()
      : route.fulfill({
          status,
          contentType: typeof body === 'string' ? 'text/html' : 'application/json',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: typeof body === 'string' ? body : JSON.stringify(body),
        }),
  );
}

export async function scrollHeight(page: Page) {
  return page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
  }));
}

/** The page looks like first load: no store selected, empty amount, placeholder, no errors. */
export async function expectEmptyPage(page: Page) {
  await expect(page.locator(SELECTED)).toHaveCount(0);
  await expect(id(page, 'amount-input')).toHaveValue('');
  await expect(id(page, 'result-empty')).toBeVisible();
  await expect(id(page, 'result-ok')).toBeHidden();
  await expect(id(page, 'result-below-min')).toBeHidden();
  await expect(id(page, 'result-server-error')).toBeHidden();
  await expect(id(page, 'store-error')).toBeHidden();
  await expect(id(page, 'amount-error')).toBeHidden();
  await expect(id(page, 'waking-line')).toBeHidden();
  await expect(id(page, 'calc-button')).toBeEnabled();
  await expect(id(page, 'calc-button')).toHaveText(T.calc);
}
