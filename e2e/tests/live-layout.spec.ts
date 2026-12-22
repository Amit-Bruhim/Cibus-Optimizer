// Live re-checks after the Netlify badge was turned off (2026-12-22):
//   M4 #9  no Netlify-injected script or element on the live page
//   M3 #28 no scroll on the live build, in every state reachable with real requests
// Real requests only: no route mocks, no fake clocks. The mocked states of #28 (loading, server error,
// stores failed, stores waking) stay covered by layout.spec.ts on the same build, locally.
import { expect, Page, test } from '@playwright/test';
import { id, scrollHeight, tile, tiles } from './helpers';

const WAKE_TIMEOUT = 90_000; // the backend may be waking (Render free tier)

async function openLive(page: Page) {
  await page.goto('/');
  await expect(tiles(page)).toHaveCount(7, { timeout: WAKE_TIMEOUT });
}

test.describe('@live #9 no Netlify-injected script', () => {
  test('#9 the live HTML and page load have no /.netlify/ script or extra element', async ({ page, request, baseURL }) => {
    test.setTimeout(150_000);
    const html = await (await request.get(baseURL!)).text();
    expect(html, 'served HTML mentions /.netlify/').not.toMatch(/\/\.netlify\//);
    const netlify: string[] = [];
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.pathname.startsWith('/.netlify/')) netlify.push(r.url());
    });
    await openLive(page);
    await page.waitForLoadState('networkidle');
    expect(netlify, 'requests to /.netlify/').toEqual([]);
    await expect(page.locator('script[src*="/.netlify/"]')).toHaveCount(0);
    const extra = await page.evaluate(() =>
      Array.from(document.body.children)
        .filter((e) => e.id !== 'root' && e.tagName !== 'SCRIPT')
        .map((e) => e.outerHTML.slice(0, 160)));
    expect(extra, 'elements outside #root').toEqual([]);
  });
});

type Step = { store: string | null; amount: string; expectTestIds: string[] };
const STATES: Record<string, Step | null> = {
  empty: null,
  normal: { store: 'shufersal', amount: '53', expectTestIds: ['result-ok'] },
  zero: { store: 'shufersal', amount: '35', expectTestIds: ['result-ok'] },
  'four-values': { store: 'victory', amount: '345', expectTestIds: ['result-ok'] },
  'four-values-shufersal': { store: 'shufersal', amount: '285', expectTestIds: ['result-ok'] },
  'below-min': { store: 'yummy', amount: '35', expectTestIds: ['result-below-min'] },
  'both-errors': { store: null, amount: 'abc', expectTestIds: ['amount-error', 'store-error'] },
};
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1366, height: 657 },
  { width: 1536, height: 730 },
  { width: 1920, height: 945 },
];

test.describe('@live M3 #28 no scroll on the live build', () => {
  // Same sizes as the local suite (PRODUCT.md M3 #28), as plain CSS-pixel viewports.
  test.use({ isMobile: false, hasTouch: false, deviceScaleFactor: 1 });

  for (const vp of VIEWPORTS) {
    test(`#28 live ${vp.width}x${vp.height}: no scroll in ${Object.keys(STATES).length} states`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize(vp);
      const bad: string[] = [];
      for (const [state, step] of Object.entries(STATES)) {
        await openLive(page);
        if (step) {
          if (step.store) await tile(page, step.store).click();
          await id(page, 'amount-input').fill(step.amount);
          await id(page, 'calc-button').click();
          for (const t of step.expectTestIds) await expect(id(page, t), `${state}: ${t}`).toBeVisible({ timeout: 60_000 });
        }
        await page.waitForTimeout(400); // entry animations
        const m = await scrollHeight(page);
        if (m.scrollHeight > m.innerHeight) bad.push(`${state}: scrollHeight ${m.scrollHeight} > ${m.innerHeight}`);
        if (m.scrollWidth > m.innerWidth) bad.push(`${state}: scrollWidth ${m.scrollWidth} > ${m.innerWidth}`);
      }
      expect(bad).toEqual([]);
    });
  }

  test('#28 live 375x667: the חשב row is above the fold on load and with both errors', async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 375, height: 667 });
    await openLive(page);
    for (const b of ['calc-button', 'reset-button']) {
      const box = await id(page, b).boundingBox();
      expect(box!.y, `${b} top`).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height, `${b} bottom on load`).toBeLessThanOrEqual(667);
    }
    await id(page, 'amount-input').fill('abc');
    await id(page, 'calc-button').click();
    await expect(id(page, 'amount-error')).toBeVisible();
    await expect(id(page, 'store-error')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    const box = await id(page, 'calc-button').boundingBox();
    expect(box!.y + box!.height, 'calc-button bottom with both errors').toBeLessThanOrEqual(667);
  });
});
