// PRODUCT.md M3 #15-#21a (real backend unless the test mocks /optimize).
import { expect, test } from '@playwright/test';
import { T, calc, clean, fulfillOptimize, giftCards, id, open, pick, resultKind, textOf, tile } from './helpers';

test('#17 שופרסל 53.5 -> בוזבז ₪3.50', async ({ page }) => {
  await open(page);
  await calc(page, 'shufersal', '53.5');
  await expect(id(page, 'result-ok')).toBeVisible();
  expect(await textOf(page, 'summary-wasted')).toContain('₪3.50');
});

test('#19 קינג סטור 10000 -> ₪200 ×50, נוצל ₪10,000', async ({ page }) => {
  await open(page);
  await calc(page, 'king', '10000');
  await expect(id(page, 'result-ok')).toBeVisible();
  expect(await giftCards(page)).toEqual([{ value: 200, count: 50 }]);
  expect(await textOf(page, 'summary-used')).toContain('₪10,000');
  expect(await textOf(page, 'summary-count')).toBe('50 כרטיסים');
});

test('4-card-value result ויקטורי 345, largest first, counts add up', async ({ page }) => {
  await open(page);
  await calc(page, 'victory', '345');
  await expect(id(page, 'result-ok')).toBeVisible();
  const cards = await giftCards(page);
  expect([
    JSON.stringify([{ value: 200, count: 1 }, { value: 100, count: 1 }, { value: 30, count: 1 }, { value: 15, count: 1 }]),
    JSON.stringify([{ value: 200, count: 1 }, { value: 90, count: 1 }, { value: 40, count: 1 }, { value: 15, count: 1 }]),
  ]).toContain(JSON.stringify(cards));
  expect(await textOf(page, 'summary-count')).toBe('4 כרטיסים');
  expect(await textOf(page, 'summary-wasted')).toContain(T.noWaste);
});

test('Latin store name takes a hyphen: מה לקנות ב-BE', async ({ page }) => {
  await open(page);
  await calc(page, 'be', '150');
  await expect(id(page, 'result-ok')).toBeVisible();
  expect(await textOf(page, 'result-heading')).toBe('מה לקנות ב-BE');
  expect(await giftCards(page)).toEqual([{ value: 100, count: 1 }, { value: 50, count: 1 }]);
});

test('every gift card shows "כרטיס מתנה" and the store name', async ({ page }) => {
  await open(page);
  await calc(page, 'shufersal', '35');
  const cards = id(page, 'result-ok').locator('[data-testid="gift-card"]');
  await expect(cards).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
    const t = clean(await cards.nth(i).innerText());
    expect(t).toContain('כרטיס מתנה');
    expect(t).toContain('שופרסל');
  }
});

test('below minimum with agorot: ויקטורי 14.99 -> ₪14.99', async ({ page }) => {
  await open(page);
  await calc(page, 'victory', '14.99');
  await expect(id(page, 'result-below-min')).toBeVisible();
  expect(await textOf(page, 'below-min-body')).toBe('הכרטיס הקטן ביותר בויקטורי הוא ₪15, ונשארו לך ₪14.99.');
  expect(await textOf(page, 'below-min-wasted')).toBe('בוזבז ₪14.99');
});

// ---------------------------------------------------------------- #20 API and network errors
for (const [status, error] of [[400, T.errNaN], [404, T.errUnknownStore], [500, T.errServer]] as const) {
  test(`#20 API ${status} -> its Hebrew error is shown, button active`, async ({ page }) => {
    await fulfillOptimize(page, status, { success: false, error });
    await open(page);
    await calc(page, 'shufersal', '53');
    await expect(id(page, 'result-server-error')).toBeVisible();
    expect(clean(await id(page, 'result-server-error').innerText())).toContain(error);
    await expect(id(page, 'calc-button')).toBeEnabled();
    await expect(id(page, 'calc-button')).toHaveText(T.calc);
  });
}

test('#20 network failure -> generic error, button active, retry works', async ({ page }) => {
  let fail = true;
  await page.route('**/optimize', (r) => (r.request().method() === 'OPTIONS' ? r.continue() : fail ? r.abort('failed') : r.continue()));
  await open(page);
  await calc(page, 'shufersal', '53');
  await expect(id(page, 'result-server-error')).toBeVisible();
  expect(clean(await id(page, 'result-server-error').innerText())).toContain(T.errServer);
  await expect(id(page, 'calc-button')).toBeEnabled();
  fail = false;
  await id(page, 'calc-button').click();
  await expect(id(page, 'result-ok')).toBeVisible();
  await expect(id(page, 'result-server-error')).toBeHidden();
});

test('#20 non-JSON 502 (e.g. a gateway page) -> generic error', async ({ page }) => {
  await fulfillOptimize(page, 502, '<html><body>Bad Gateway</body></html>');
  await open(page);
  await calc(page, 'shufersal', '53');
  await expect(id(page, 'result-server-error')).toBeVisible();
  expect(clean(await id(page, 'result-server-error').innerText())).toContain(T.errServer);
});

test('#20 no response within 90 s -> generic error, button active', async ({ page }) => {
  await page.clock.install();
  await page.route('**/optimize', () => { /* never answer */ });
  await open(page);
  await calc(page, 'shufersal', '53');
  await expect(id(page, 'calc-button')).toHaveText(T.calcLoading);
  await page.clock.fastForward('01:29');
  await expect(id(page, 'result-server-error')).toBeHidden();
  await page.clock.fastForward('00:02');
  await expect(id(page, 'result-server-error')).toBeVisible();
  expect(clean(await id(page, 'result-server-error').innerText())).toContain(T.errServer);
  await expect(id(page, 'calc-button')).toBeEnabled();
});

// ---------------------------------------------------------------- #21 stale results
test('#21 changing the store removes the result', async ({ page }) => {
  await open(page);
  await calc(page, 'shufersal', '53');
  await expect(id(page, 'result-ok')).toBeVisible();
  await tile(page, 'victory').click();
  await expect.poll(() => resultKind(page)).toBe('result-empty');
});

test('#21 editing the amount removes the result (ok and below-minimum)', async ({ page }) => {
  await open(page);
  await calc(page, 'shufersal', '53');
  await expect(id(page, 'result-ok')).toBeVisible();
  await id(page, 'amount-input').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace'); // 53 -> 5
  await expect(id(page, 'amount-input')).toHaveValue('5');
  await expect.poll(() => resultKind(page)).toBe('result-empty');
  await calc(page, 'yummy', '35');
  await expect(id(page, 'result-below-min')).toBeVisible();
  await id(page, 'amount-input').click();
  await page.keyboard.press('End');
  await page.keyboard.type('0'); // 35 -> 350
  await expect(id(page, 'amount-input')).toHaveValue('350');
  await expect.poll(() => resultKind(page)).toBe('result-empty');
});

test('#21 changing the store removes a server error', async ({ page }) => {
  await fulfillOptimize(page, 500, { success: false, error: T.errServer });
  await open(page);
  await calc(page, 'shufersal', '53');
  await expect(id(page, 'result-server-error')).toBeVisible();
  await pick(page, 'king');
  await expect(id(page, 'result-server-error')).toBeHidden();
});

// ---------------------------------------------------------------- #21a scroll into view
for (const vp of [{ width: 390, height: 844 }, { width: 375, height: 667 }]) {
  for (const [state, store, amount, testId, mock] of [
    ['result', 'victory', '345', 'result-ok', false],
    ['below-minimum', 'yummy', '35', 'result-below-min', false],
    ['server error', 'shufersal', '53', 'result-server-error', true],
  ] as const) {
    test(`#21a ${vp.width}x${vp.height}: ${state} is scrolled into view`, async ({ page }) => {
      await page.setViewportSize(vp);
      if (mock) await fulfillOptimize(page, 500, { success: false, error: T.errServer });
      await open(page);
      await calc(page, store, amount);
      await expect(id(page, testId)).toBeVisible();
      await expect
        .poll(async () => id(page, testId).evaluate((el) => {
          const top = el.getBoundingClientRect().top;
          return top >= 0 && top < window.innerHeight - 40;
        }), { message: 'top of the result must be inside the viewport' })
        .toBe(true);
    });
  }
}
