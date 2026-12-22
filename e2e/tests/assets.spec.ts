// PRODUCT.md M3 #31: requests only to the site's origin and the API; Heebo ships in dist/.
import { expect, test } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { API_URL, calc, id, open } from './helpers';

test('#31 every request goes to the page origin or the API (load, result, error, stores retry)', async ({ page, baseURL }) => {
  const allowed = new Set([new URL(baseURL!).origin, new URL(API_URL).origin]);
  const foreign: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'data:' || u.protocol === 'blob:') return;
    if (!allowed.has(u.origin)) foreign.push(r.url());
  });
  await open(page);
  await page.waitForLoadState('networkidle');
  await calc(page, 'victory', '345');
  await expect(id(page, 'result-ok')).toBeVisible();
  await calc(page, 'yummy', '35');
  await expect(id(page, 'result-below-min')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(foreign, 'requests to other hosts').toEqual([]);
});

test('#31 the Heebo font is actually loaded and used', async ({ page }) => {
  await open(page);
  await page.waitForLoadState('networkidle');
  const r = await page.evaluate(async () => {
    await document.fonts.ready;
    const fam = getComputedStyle(document.querySelector('[data-testid="page-title"]')!).fontFamily;
    return { fam, loaded: document.fonts.check('700 16px Heebo') && Array.from(document.fonts).some((f) => /heebo/i.test(f.family) && f.status === 'loaded') };
  });
  expect(r.fam.toLowerCase()).toContain('heebo');
  expect(r.loaded, 'a Heebo FontFace is loaded from the site').toBe(true);
});

test('#31 built dist/ contains the Heebo font files and no third-party URLs', async () => {
  const dist = path.resolve(__dirname, '../../frontend/dist');
  test.skip(!fs.existsSync(dist), 'frontend/dist not built yet (run npm run build in frontend/)');
  const files: string[] = [];
  const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((f) =>
    f.isDirectory() ? walk(path.join(d, f.name)) : files.push(path.join(d, f.name)));
  walk(dist);
  const fonts = files.filter((f) => /\.(woff2?|ttf|otf)$/i.test(f));
  expect(fonts.length, 'font files in dist').toBeGreaterThan(0);
  expect(fonts.some((f) => /heebo/i.test(path.basename(f))) ||
    files.filter((f) => f.endsWith('.css')).some((c) => /font-family:\s*["']?Heebo/i.test(fs.readFileSync(c, 'utf8'))),
    'Heebo font files or @font-face in dist').toBe(true);
  const thirdParty: string[] = [];
  for (const f of files.filter((x) => /\.(html|css|js)$/.test(x))) {
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(/https?:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.[\w.-]+|unpkg\.com|cdnjs\.[\w.-]+|jsdelivr\.net)[^\s"')]*/g))
      thirdParty.push(`${path.relative(dist, f)}: ${m[0]}`);
  }
  expect(thirdParty).toEqual([]);
});
