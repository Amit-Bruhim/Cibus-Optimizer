// PRODUCT.md M3 #14 (loading, double tap, waking line), #26, #27 (reset), plus reset on the empty page.
import { expect, test } from '@playwright/test';
import { T, calc, expectEmptyPage, fulfillOptimize, holdOptimize, id, open, pick, track } from './helpers';

test('#14 while loading: מחשב..., disabled; double tap sends one request', async ({ page }) => {
  const optimize = track(page, '/optimize');
  const hold = await holdOptimize(page);
  await open(page);
  await pick(page, 'shufersal');
  await id(page, 'amount-input').fill('53');
  await id(page, 'calc-button').dblclick();
  await hold.waitHeld(1);
  await expect(id(page, 'calc-button')).toHaveText(T.calcLoading);
  await expect(id(page, 'calc-button')).toBeDisabled();
  await id(page, 'calc-button').click({ force: true }); // a third tap on the disabled button
  await page.waitForTimeout(300);
  expect(optimize.length).toBe(1);
  await hold.releaseAll();
  await expect(id(page, 'result-ok')).toBeVisible();
  await expect(id(page, 'calc-button')).toBeEnabled();
  await expect(id(page, 'calc-button')).toHaveText(T.calc);
});

test('#14 Enter while loading does not send a second request', async ({ page }) => {
  const optimize = track(page, '/optimize');
  const hold = await holdOptimize(page);
  await open(page);
  await pick(page, 'shufersal');
  await id(page, 'amount-input').fill('53');
  await id(page, 'amount-input').press('Enter');
  await hold.waitHeld(1);
  await id(page, 'amount-input').press('Enter');
  await id(page, 'amount-input').press('Enter');
  await page.waitForTimeout(300);
  expect(optimize.length).toBe(1);
  await hold.releaseAll();
  await expect(id(page, 'result-ok')).toBeVisible();
});

test('#14 waking line: absent before 3 s, shown after 3 s, gone with the result', async ({ page }) => {
  const hold = await holdOptimize(page);
  await open(page);
  await calc(page, 'shufersal', '53');
  await hold.waitHeld(1);
  const start = Date.now();
  await page.waitForTimeout(2300);
  await expect(id(page, 'waking-line')).toBeHidden();
  await expect(id(page, 'waking-line')).toBeVisible({ timeout: 2500 });
  expect(Date.now() - start).toBeGreaterThanOrEqual(2900);
  await expect(id(page, 'waking-line')).toHaveText(T.waking);
  await hold.releaseAll();
  await expect(id(page, 'result-ok')).toBeVisible();
  await expect(id(page, 'waking-line')).toBeHidden();
});

test('#14 waking line is not shown for a fast answer', async ({ page }) => {
  await open(page);
  await calc(page, 'shufersal', '53');
  await expect(id(page, 'result-ok')).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(id(page, 'waking-line')).toBeHidden();
});

test('#26 reset after both inline errors', async ({ page }) => {
  await open(page);
  await calc(page, null, 'abc');
  await expect(id(page, 'store-error')).toBeVisible();
  await expect(id(page, 'amount-error')).toBeVisible();
  await id(page, 'reset-button').click();
  await expectEmptyPage(page);
  await expect(id(page, 'amount-input')).not.toHaveAttribute('aria-invalid', 'true');
});

test('#26 reset after the server error', async ({ page }) => {
  await fulfillOptimize(page, 500, { success: false, error: T.errServer });
  await open(page);
  await calc(page, 'shufersal', '53');
  await expect(id(page, 'result-server-error')).toBeVisible();
  await id(page, 'reset-button').click();
  await expectEmptyPage(page);
});

test('reset after below-minimum', async ({ page }) => {
  await open(page);
  await calc(page, 'yummy', '35');
  await expect(id(page, 'result-below-min')).toBeVisible();
  await id(page, 'reset-button').click();
  await expectEmptyPage(page);
});

test('reset on the empty page does nothing and shows no error', async ({ page }) => {
  const sent: string[] = [];
  await open(page);
  page.on('request', (r) => sent.push(new URL(r.url()).pathname));
  await id(page, 'reset-button').click();
  await expectEmptyPage(page);
  await page.waitForTimeout(300);
  expect(sent.filter((p) => /\/(optimize|brands|health)$/.test(p))).toEqual([]);
});

test('#27 reset while loading: page resets, חשב active, late answer ignored', async ({ page }) => {
  const hold = await holdOptimize(page);
  await open(page);
  await calc(page, 'shufersal', '53');
  await hold.waitHeld(1);
  await page.waitForTimeout(3200); // let the waking line appear too
  await expect(id(page, 'waking-line')).toBeVisible();
  await id(page, 'reset-button').click();
  await expectEmptyPage(page);
  await hold.releaseAll(); // the real backend answers now
  await page.waitForTimeout(1500);
  await expectEmptyPage(page);
});

test('#27 late ERROR answer after reset is ignored too', async ({ page }) => {
  const hold = await holdOptimize(page);
  await open(page);
  await calc(page, 'shufersal', '53');
  await hold.waitHeld(1);
  await id(page, 'reset-button').click();
  await expectEmptyPage(page);
  await hold.fulfillAll(500, { success: false, error: T.errServer });
  await page.waitForTimeout(1000);
  await expectEmptyPage(page);
});

test('#27 reset while loading, then a new calculation shows only the new result', async ({ page }) => {
  let first = true;
  const held: import('@playwright/test').Route[] = [];
  await page.route('**/optimize', (route) => {
    if (route.request().method() === 'OPTIONS') return route.continue();
    if (first) { first = false; held.push(route); return; }
    return route.continue();
  });
  await open(page);
  await calc(page, 'shufersal', '53');           // will be held
  await expect.poll(() => held.length).toBe(1);
  await id(page, 'reset-button').click();
  await calc(page, 'yummy', '35');               // answered at once: below minimum
  await expect(id(page, 'result-below-min')).toBeVisible();
  await held[0].continue();                      // the stale שופרסל answer arrives late
  await page.waitForTimeout(1500);
  await expect(id(page, 'result-below-min')).toBeVisible();
  await expect(id(page, 'result-ok')).toBeHidden();
});

test('stale answer after editing the amount mid-request is not shown next to the new input', async ({ page }) => {
  const hold = await holdOptimize(page);
  await open(page);
  await calc(page, 'shufersal', '53');
  await hold.waitHeld(1);
  await id(page, 'amount-input').fill('60');
  await hold.releaseAll();
  await page.waitForTimeout(1000);
  // A result for 53 next to an input of 60 would be misleading (DECISIONS "Stale results are cleared").
  // Either no result, or a result that matches 60 (שופרסל 60 wastes nothing). The 53 answer wastes ₪3.
  if (await id(page, 'result-ok').isVisible()) {
    expect(await id(page, 'summary-wasted').innerText(), 'a result for 53 is shown next to 60').toContain(T.noWaste);
  }
});
