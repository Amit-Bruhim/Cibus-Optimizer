// PRODUCT.md M3 #24: criteria 15, 16, 18, 8 and 25 against the real local backend.
import { expect, test } from '@playwright/test';
import { T, calc, clean, expectEmptyPage, giftCards, id, open, textOf, track } from './helpers';

test.describe('@smoke M3 #24 against the real backend', () => {
  test('#15 שופרסל 53 -> one ₪50 card, נוצל ₪50, בוזבז ₪3, כרטיס אחד', async ({ page }) => {
    await open(page);
    await calc(page, 'shufersal', '53');
    await expect(id(page, 'result-ok')).toBeVisible();
    expect(await textOf(page, 'result-heading')).toBe('מה לקנות בשופרסל');
    expect(await giftCards(page)).toEqual([{ value: 50, count: 1 }]);
    expect(await textOf(page, 'summary-used')).toContain('נוצל');
    expect(await textOf(page, 'summary-used')).toContain('₪50');
    expect(await textOf(page, 'summary-wasted')).toContain('בוזבז');
    expect(await textOf(page, 'summary-wasted')).toContain('₪3');
    expect(await textOf(page, 'summary-wasted')).not.toContain('₪3.');
    expect(await textOf(page, 'summary-count')).toBe('כרטיס אחד');
  });

  test('#16 שופרסל 35 -> ₪20 before ₪15, green בלי בזבוז, 2 כרטיסים', async ({ page }) => {
    await open(page);
    await calc(page, 'shufersal', '35');
    await expect(id(page, 'result-ok')).toBeVisible();
    expect(await giftCards(page)).toEqual([
      { value: 20, count: 1 },
      { value: 15, count: 1 },
    ]);
    await expect(id(page, 'summary-wasted')).toHaveAttribute('data-zero', 'true');
    expect(await textOf(page, 'summary-wasted')).toContain(T.noWaste);
    expect(await textOf(page, 'summary-count')).toBe('2 כרטיסים');
    // "green": the wasted tile's background or text is green-dominant
    const green = await id(page, 'summary-wasted').evaluate((el) => {
      const rgb = (c: string) => (c.match(/\d+(\.\d+)?/g) ?? []).map(Number);
      const s = getComputedStyle(el);
      return [s.backgroundColor, s.color, s.borderColor].map(rgb).some(([r, g, b, a]) => (a ?? 1) > 0 && g > r + 20 && g > b);
    });
    expect(green, 'wasted tile should be green when wasted is 0').toBe(true);
  });

  test('#18 יאמי 35 -> below-minimum state, no gift cards', async ({ page }) => {
    await open(page);
    await calc(page, 'yummy', '35');
    await expect(id(page, 'result-below-min')).toBeVisible();
    expect(await textOf(page, 'below-min-body')).toBe('הכרטיס הקטן ביותר ביאמי הוא ₪40, ונשארו לך ₪35.');
    expect(await textOf(page, 'below-min-wasted')).toBe('בוזבז ₪35');
    expect(clean(await id(page, 'result-below-min').innerText())).toContain('הסכום קטן מהכרטיס הקטן ביותר');
    await expect(page.locator('[data-testid="gift-card"]')).toHaveCount(0);
    await expect(id(page, 'result-ok')).toBeHidden();
  });

  test('#8 empty amount (and only spaces) -> יש להזין סכום, no request', async ({ page }) => {
    const optimize = track(page, '/optimize');
    await open(page);
    await calc(page, 'shufersal', '');
    await expect(id(page, 'amount-error')).toHaveText(T.errEmpty);
    await expect(id(page, 'amount-input')).toHaveAttribute('aria-invalid', 'true');
    await calc(page, null, '   ');
    await expect(id(page, 'amount-error')).toHaveText(T.errEmpty);
    await expect(id(page, 'result-empty')).toBeVisible();
    await page.waitForTimeout(500);
    expect(optimize.length).toBe(0);
  });

  test('#25 reset after a result -> empty page, no request sent', async ({ page }) => {
    await open(page);
    await calc(page, 'shufersal', '53');
    await expect(id(page, 'result-ok')).toBeVisible();
    const sent: string[] = [];
    page.on('request', (r) => sent.push(r.url()));
    await id(page, 'reset-button').click();
    await expectEmptyPage(page);
    await page.waitForTimeout(500);
    expect(sent.filter((u) => /\/(optimize|brands|health)$/.test(new URL(u).pathname)), 'reset must send no request').toEqual([]);
  });
});
