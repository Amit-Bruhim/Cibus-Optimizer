// PRODUCT.md M3 #7-#13, #10a, #10b. Invalid input must send no /optimize request.
import { expect, test } from '@playwright/test';
import { T, calc, clean, giftCards, id, open, pick, track } from './helpers';

async function noRequest(optimize: unknown[]) {
  await new Promise((r) => setTimeout(r, 400));
  expect(optimize.length, 'no /optimize request for invalid input').toBe(0);
}

test('#7 no store -> יש לבחור חנות under the store list, no request', async ({ page }) => {
  const optimize = track(page, '/optimize');
  await open(page);
  await calc(page, null, '53');
  await expect(id(page, 'store-error')).toHaveText(T.errNoStore);
  await expect(id(page, 'amount-error')).toBeHidden();
  // directly under the store list
  const list = await id(page, 'store-list').boundingBox();
  const err = await id(page, 'store-error').boundingBox();
  expect(err!.y).toBeGreaterThanOrEqual(list!.y + list!.height - 1);
  expect(err!.y - (list!.y + list!.height)).toBeLessThan(40);
  await noRequest(optimize);
});

const NAN_INPUTS = ['abc', '1e3', '1,000', '53,500', '1,000.5', '14.999', '5a', '₪53', '5..3', '5,,3', '53.001', '+5', '0x10'];
for (const value of NAN_INPUTS) {
  test(`#9 "${value}" -> not-a-number error, no request`, async ({ page }) => {
    const optimize = track(page, '/optimize');
    await open(page);
    await calc(page, 'shufersal', value);
    await expect(id(page, 'amount-error')).toHaveText(T.errNaN);
    await expect(id(page, 'amount-input')).toHaveAttribute('aria-invalid', 'true');
    await noRequest(optimize);
  });
}

for (const value of ['0', '-5', '0.00', '-0.01', '-0']) {
  test(`#10 "${value}" -> must be greater than 0, no request`, async ({ page }) => {
    const optimize = track(page, '/optimize');
    await open(page);
    await calc(page, 'shufersal', value);
    await expect(id(page, 'amount-error')).toHaveText(T.errNotPositive);
    await noRequest(optimize);
  });
}

for (const value of ['10000.01', '10001', '50000']) {
  test(`#10a "${value}" -> maximum ₪10,000, no request`, async ({ page }) => {
    const optimize = track(page, '/optimize');
    await open(page);
    await calc(page, 'shufersal', value);
    await expect(id(page, 'amount-error')).toHaveText(T.errTooLarge);
    await noRequest(optimize);
  });
}

const VALID: [string, number][] = [
  ['53,5', 53.5], ['53.5', 53.5], ['53.50', 53.5], ['53,50', 53.5], [' 53 ', 53], ['10000', 10000], ['0.5', 0.5], ['53,05', 53.05],
];
for (const [value, amount] of VALID) {
  test(`#9 #10b "${value}" is valid and sends amount ${amount} as a JSON number`, async ({ page }) => {
    const optimize = track(page, '/optimize');
    await open(page);
    await calc(page, 'shufersal', value);
    await expect.poll(() => optimize.length).toBe(1);
    const body = optimize[0].postDataJSON();
    expect(body).toEqual({ brand: 'shufersal', amount });
    expect(typeof body.amount).toBe('number');
    expect(optimize[0].headers()['content-type']).toContain('application/json');
    await expect(id(page, 'amount-error')).toBeHidden();
  });
}

test('#10b שופרסל 53,5 gives exactly the result of 53.5', async ({ page }) => {
  await open(page);
  await calc(page, 'shufersal', '53.5');
  await expect(id(page, 'result-ok')).toBeVisible();
  const a = { cards: await giftCards(page), text: clean(await id(page, 'result-ok').innerText()) };
  await calc(page, null, '53,5');
  await expect(id(page, 'result-ok')).toBeVisible();
  const b = { cards: await giftCards(page), text: clean(await id(page, 'result-ok').innerText()) };
  expect(b).toEqual(a);
  expect(b.text).toContain('₪3.50');
});

test('#11 both invalid -> both errors at once, no request', async ({ page }) => {
  const optimize = track(page, '/optimize');
  await open(page);
  await calc(page, null, 'abc');
  await expect(id(page, 'store-error')).toHaveText(T.errNoStore);
  await expect(id(page, 'amount-error')).toHaveText(T.errNaN);
  await calc(page, null, '');
  await expect(id(page, 'store-error')).toHaveText(T.errNoStore);
  await expect(id(page, 'amount-error')).toHaveText(T.errEmpty);
  await noRequest(optimize);
});

test('#12 editing the amount clears its error; picking a store clears the store error', async ({ page }) => {
  await open(page);
  await calc(page, null, '');
  await expect(id(page, 'store-error')).toBeVisible();
  await expect(id(page, 'amount-error')).toBeVisible();
  await id(page, 'amount-input').pressSequentially('5');
  await expect(id(page, 'amount-error')).toBeHidden();
  await expect(id(page, 'amount-input')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(id(page, 'store-error')).toBeVisible();
  await pick(page, 'shufersal');
  await expect(id(page, 'store-error')).toBeHidden();
});

test('#13 Enter in the amount field = חשב', async ({ page }) => {
  const optimize = track(page, '/optimize');
  await open(page);
  await pick(page, 'shufersal');
  await id(page, 'amount-input').fill('53');
  await id(page, 'amount-input').press('Enter');
  await expect(id(page, 'result-ok')).toBeVisible();
  expect(optimize.length).toBe(1);
});

test('#13 Enter with invalid input shows the error and sends nothing', async ({ page }) => {
  const optimize = track(page, '/optimize');
  await open(page);
  await id(page, 'amount-input').fill('abc');
  await id(page, 'amount-input').press('Enter');
  await expect(id(page, 'amount-error')).toHaveText(T.errNaN);
  await expect(id(page, 'store-error')).toHaveText(T.errNoStore);
  await noRequest(optimize);
  expect(page.url()).not.toContain('?'); // the form did not do a native GET submit
});
