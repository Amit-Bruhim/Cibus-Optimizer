import { defineConfig, devices } from '@playwright/test';

// Owner: ella (QA). Runs against servers that are already running:
//   frontend  E2E_BASE_URL (default http://localhost:5173)
//   backend   E2E_API_URL  (default http://localhost:5001)
// Nothing is started or stopped by the tests.
//
// Projects:
//   chromium, webkit  the full local suite (mocks, fake clocks, timing). Refuses non-local URLs.
//   live, live-iphone M4 live smoke (tests/live.spec.ts) and live re-checks of #9/#28 (tests/live-layout.spec.ts): real requests only, no mocks.
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(baseURL);

// The full suite intercepts requests and uses fake clocks; it must never run against the live site.
const localOnly = isLocal ? ['**/live*.spec.ts'] : ['**/*'];

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: false,
  workers: 1, // one shared backend and dev server; keep timing tests honest
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL,
    locale: 'he-IL',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', testIgnore: localOnly, use: { ...devices['Desktop Chrome'] } },
    // Safari engine (the CEO's phone may be an iPhone). Run with: npm run test:webkit
    { name: 'webkit', testIgnore: localOnly, use: { ...devices['Desktop Safari'] } },
    // M4 live smoke on phone profiles. Cold start (@coldstart) needs 15+ min idle: npm run test:coldstart
    { name: 'live', testMatch: '**/live*.spec.ts', timeout: 120_000, use: { ...devices['Pixel 7'] } },
    { name: 'live-iphone', testMatch: '**/live*.spec.ts', timeout: 120_000, use: { ...devices['iPhone 13'] } },
  ],
});
