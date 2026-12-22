// PRODUCT.md M3 #1 (screenshots for manual comparison), #22, #28, #29, #30.
import { expect, Page, test } from '@playwright/test';
import * as path from 'node:path';
import { T, calc, fulfillOptimize, holdOptimize, id, open, scrollHeight, tiles } from './helpers';

const PHONE = { width: 390, height: 844 };
const DESKTOPS = [{ width: 1366, height: 657 }, { width: 1536, height: 730 }, { width: 1920, height: 945 }];
const VIEWPORTS = [PHONE, ...DESKTOPS];

type State = 'empty' | 'normal' | 'zero' | 'four-values' | 'four-values-shufersal' | 'below-min' | 'both-errors' | 'server-error' | 'loading' | 'stores-failed' | 'stores-waking';
const STATES: State[] = ['empty', 'normal', 'zero', 'four-values', 'four-values-shufersal', 'below-min', 'both-errors', 'server-error', 'loading', 'stores-failed', 'stores-waking'];

async function reach(page: Page, state: State) {
  if (state === 'stores-waking') { // #3a: /brands slower than 3 s
    await page.route('**/brands', () => { /* hold */ });
    await page.goto('/');
    await expect(id(page, 'waking-line')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(300);
    return;
  }
  if (state === 'stores-failed') {
    await page.route('**/brands', (r) => r.abort('failed'));
    await page.goto('/');
    await expect(id(page, 'stores-load-error')).toBeVisible();
    return;
  }
  if (state === 'server-error') await fulfillOptimize(page, 500, { success: false, error: T.errServer });
  const hold = state === 'loading' ? await holdOptimize(page) : null;
  await open(page);
  switch (state) {
    case 'empty': break;
    case 'normal': await calc(page, 'shufersal', '53'); await expect(id(page, 'result-ok')).toBeVisible(); break;
    case 'zero': await calc(page, 'shufersal', '35'); await expect(id(page, 'result-ok')).toBeVisible(); break;
    case 'four-values': await calc(page, 'victory', '345'); await expect(id(page, 'result-ok')).toBeVisible(); break;
    case 'four-values-shufersal': await calc(page, 'shufersal', '285'); await expect(id(page, 'result-ok')).toBeVisible(); break;
    case 'below-min': await calc(page, 'yummy', '35'); await expect(id(page, 'result-below-min')).toBeVisible(); break;
    case 'both-errors': await calc(page, null, 'abc'); await expect(id(page, 'amount-error')).toBeVisible(); await expect(id(page, 'store-error')).toBeVisible(); break;
    case 'server-error': await calc(page, 'shufersal', '53'); await expect(id(page, 'result-server-error')).toBeVisible(); break;
    case 'loading':
      await calc(page, 'shufersal', '53');
      await hold!.waitHeld(1);
      await expect(id(page, 'waking-line')).toBeVisible({ timeout: 5000 }); // tallest loading state
      break;
  }
  await page.waitForTimeout(400); // let entry animations settle
}

for (const vp of VIEWPORTS) {
  for (const state of STATES) {
    test(`#28 no scroll at ${vp.width}x${vp.height}: ${state}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await reach(page, state);
      const m = await scrollHeight(page);
      expect(m.scrollHeight, `scrollHeight ${m.scrollHeight} > viewport ${m.innerHeight}`).toBeLessThanOrEqual(m.innerHeight);
      expect(m.scrollWidth, 'no horizontal scroll').toBeLessThanOrEqual(m.innerWidth);
      await page.screenshot({ path: path.join(__dirname, '..', 'screenshots', `${vp.width}x${vp.height}-${state}.png`) });
    });
  }
}

test('#28 375x667: the חשב row is visible on load without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page);
  for (const b of ['calc-button', 'reset-button']) {
    const box = await id(page, b).boundingBox();
    expect(box!.y + box!.height, `${b} bottom must be above the fold`).toBeLessThanOrEqual(667);
    expect(box!.y).toBeGreaterThanOrEqual(0);
  }
});

test('#28 375x667: חשב row still above the fold with both errors showing', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page);
  await calc(page, null, 'abc');
  await expect(id(page, 'amount-error')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  const box = await id(page, 'calc-button').boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(667);
});

test('phone 390x844: result area starts directly under the button row', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await reach(page, 'normal');
  const btn = await id(page, 'calc-button').boundingBox();
  const res = await id(page, 'result-area').boundingBox();
  expect(res!.y).toBeGreaterThanOrEqual(btn!.y + btn!.height - 1);
  expect(res!.y - (btn!.y + btn!.height), 'gap between buttons and result').toBeLessThanOrEqual(32);
});

for (const vp of DESKTOPS) {
  for (const state of STATES) {
    test(`#29 balanced columns at ${vp.width}x${vp.height}: ${state}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await reach(page, state);
      const f = await id(page, 'form-column').boundingBox();
      const r = await id(page, 'result-column').boundingBox();
      expect(Math.abs(f!.y - r!.y), `tops differ: form ${f!.y}, result ${r!.y}`).toBeLessThanOrEqual(2);
      expect(Math.abs(f!.y + f!.height - (r!.y + r!.height)), `bottoms differ: form ${f!.y + f!.height}, result ${r!.y + r!.height}`).toBeLessThanOrEqual(8);
      expect(r!.x + r!.width <= f!.x + 1 || f!.x + f!.width <= r!.x + 1, 'columns side by side').toBe(true);
    });
  }
}

// ---------------------------------------------------------------- #22 375 px
async function shekelBeforeDigits(page: Page, testId: string) {
  return id(page, testId).evaluate((root) => {
    const chars: { node: Text; i: number; ch: string }[] = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null)
      for (let i = 0; i < n.data.length; i++) chars.push({ node: n, i, ch: n.data[i] });
    const rect = (c: { node: Text; i: number }) => {
      const r = document.createRange(); r.setStart(c.node, c.i); r.setEnd(c.node, c.i + 1);
      return r.getBoundingClientRect();
    };
    const out: string[] = [];
    chars.forEach((c, k) => {
      if (c.ch !== '₪') return;
      const digit = chars.slice(k + 1).find((d) => /\d/.test(d.ch));
      if (!digit) return;
      const a = rect(c), b = rect(digit);
      if (!(a.right <= b.left + 1 && Math.abs(a.top - b.top) < a.height)) out.push(`₪ at x=${a.left.toFixed(0)} not left of digit at x=${b.left.toFixed(0)}`);
    });
    return out;
  });
}

for (const [state, ids] of [
  ['normal', ['summary-used', 'summary-wasted']],
  ['zero', ['summary-used']],
  ['below-min', ['below-min-body', 'below-min-wasted']],
] as const) {
  test(`#22 375 px: no horizontal scroll, ₪ before the digits (${state})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await reach(page, state);
    const m = await scrollHeight(page);
    expect(m.scrollWidth).toBeLessThanOrEqual(m.innerWidth);
    for (const t of ids) expect(await shekelBeforeDigits(page, t), t).toEqual([]);
  });
}

test('#22 375 px: ₪3.50 and ₪10,000 render in order', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page);
  await calc(page, 'shufersal', '53.5');
  await expect(id(page, 'result-ok')).toBeVisible();
  expect(await shekelBeforeDigits(page, 'summary-wasted')).toEqual([]);
  await calc(page, 'king', '10000');
  await expect(id(page, 'summary-used')).toContainText('10,000');
  expect(await shekelBeforeDigits(page, 'summary-used')).toEqual([]);
});

// The readability floor is 10 px: the approved M1 design uses 10-11 px for small labels
// (store subtitle, step numbers, "כרטיס מתנה"), and alex's build matches it pixel for pixel.
test('#22 375 px: visible text is at least 10 px and nothing overflows the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await reach(page, 'four-values');
  const problems = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!own || !el.offsetParent) continue;
      const s = getComputedStyle(el); const r = el.getBoundingClientRect();
      if (parseFloat(s.fontSize) < 10) out.push(`${el.textContent!.trim().slice(0, 20)}: ${s.fontSize}`);
      if (r.right > window.innerWidth + 1 || r.left < -1) out.push(`${el.textContent!.trim().slice(0, 20)}: outside x ${r.left}-${r.right}`);
    }
    return out;
  });
  expect(problems).toEqual([]);
});

// ---------------------------------------------------------------- #30 cursor
test('#30 pointer cursor on tiles, חשב, איפוס; not on disabled חשב; text cursor on the field', async ({ page }) => {
  const hold = await holdOptimize(page);
  await open(page);
  const cursor = (l: ReturnType<typeof id>) => l.evaluate((el) => getComputedStyle(el).cursor);
  const all = tiles(page);
  await expect(all).toHaveCount(7);
  for (let i = 0; i < 7; i++) expect(await cursor(all.nth(i))).toBe('pointer');
  expect(await cursor(id(page, 'calc-button'))).toBe('pointer');
  expect(await cursor(id(page, 'reset-button'))).toBe('pointer');
  expect(['auto', 'text']).toContain(await cursor(id(page, 'amount-input')));
  await calc(page, 'shufersal', '53');
  await hold.waitHeld(1);
  await expect(id(page, 'calc-button')).toBeDisabled();
  expect(await cursor(id(page, 'calc-button'))).not.toBe('pointer');
  await hold.releaseAll();
});

test('#30 pointer cursor on נסו שוב', async ({ page }) => {
  await reach(page, 'stores-failed');
  expect(await id(page, 'stores-retry').evaluate((el) => getComputedStyle(el).cursor)).toBe('pointer');
});
