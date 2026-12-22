# E2E tests (owner: ella)

Playwright tests for PRODUCT.md M3. They do not start or stop any server.

1. Backend on http://localhost:5001 (`cd backend && .venv\Scripts\activate && python app.py`).
2. Frontend dev server on http://localhost:5173 (`cd frontend && npm run dev`, with `VITE_API_URL=http://localhost:5001`).
3. Here: `npm install`, `npx playwright install chromium` once, then:
   - `npm test`: everything
   - `npm run test:smoke`: M3 #24 only (criteria 15, 16, 18, 8, 25)
   - `npm run test:webkit`: everything on the Safari engine (`npx playwright install webkit` once)

Other URLs: set `E2E_BASE_URL` / `E2E_API_URL`.
Screenshots of every state at every test viewport land in `screenshots/` (for the M3 #1 design comparison).
The `dist/` check (#31) needs `npm run build` in `frontend/` first, otherwise it is skipped.

## Live (M4)
Point the live smoke at the deployed site; localhost stays the default:
```
E2E_BASE_URL=https://cibus-optimizer.netlify.app E2E_API_URL=https://cibus-optimizer-api.onrender.com npm run test:live
E2E_BASE_URL=... E2E_API_URL=... npm run test:coldstart   # only after 15+ minutes of backend idle
```
`test:live` runs `tests/live.spec.ts` (M4 #3, #4, #5, #7, #9, #10) and `tests/live-layout.spec.ts` (#9 no Netlify-injected script, M3 #28 no scroll in the states reachable without mocks) on Pixel 7 and iPhone 13 profiles, with real requests only.
The full suite (`npm test`, `npm run test:webkit`) uses mocks and fake clocks, so it refuses to run against a non-localhost URL.
Local rehearsal: run the backend with `ALLOWED_ORIGINS=<frontend origin>` (e.g. `http://localhost:4180` for `vite preview --port 4180`), otherwise the #7 CORS test fails by design.
