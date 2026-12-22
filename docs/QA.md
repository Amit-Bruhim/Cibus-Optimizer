# QA: Cibus Card Optimizer

Owner: ella (QA). Last updated: 2026-12-22.
Source of truth: `docs/PRODUCT.md` section 8 (criterion numbers below are the M2 numbers there). Contract: `docs/API.md`.

## Ground rules
- A criterion is PASS only if a test for it was actually run against the real code and passed. Anything not run is listed as "not tested".
- Ties: when several mixes waste the same and use the same number of cards, every listed mix is accepted. No test depends on which one the solver returns.
- The tests are independent of almog's code: the brute-force oracle in `backend/tests/` is my own DP and does not import `solver.py`. Store data in the example tests is copied from PRODUCT.md section 4, not read from `brands.json`, so a wrong `brands.json` fails the tests instead of being trusted.
- Bugs go to the owner (almog for `backend/`) with repro steps, expected, actual, exact error and severity (Blocker / Major / Minor). Every fix is re-tested by me.

## Pre-check of the spec (2026-12-22)
I ran my own DP over every example row in PRODUCT.md M2 #9-39 and the two stress cases (ויקטורי 345, שופרסל 285) before writing tests.
- Used, wasted and card count match dana's hand-computed values in every row.
- Every tie row lists all the optimal mixes (no missing alternative), so "accept any listed option" equals "accept any optimal mix".

## M2: Backend test plan

Test files (owner ella), run with `pytest` from `backend/` using `backend/.venv`:
- `backend/tests/qa_common.py`: shared helpers, the PRODUCT.md store table and my own DP oracle (no backend imports).
- `backend/tests/test_api.py`: Flask test client. Endpoints, example rows, invariants, validation, timing, CORS.
- `backend/tests/test_bruteforce.py`: independent DP oracle, every store × every whole amount 1..1000 through the API, a sample 1001..10000, and the same with CBC forced to fail (DP fallback path).
- Plus a real-HTTP pass against `python app.py` (port 5001), and a one-off sweep of all 70,000 store × amount cases 1..10000 (scratch script, not in the suite: about 5 minutes).

| M2 # | Criterion | How it is tested | File / test |
|---|---|---|---|
| 1 | `GET /health` → 200 | Status 200 and body shape per API.md | test_api.py `test_health` |
| 2 | `/brands` = 7 stores, exact Hebrew names, values, order | Compare with a copy of section 4 (names, values, order); ids unique; values sorted per API.md | `test_brands_*` |
| 3 | Success shape | Every success in every test: `success: true`, `status` in {ok, below_minimum}, `wasted` present | shared `check_success` helper |
| 4 | Card values belong to the store, counts whole ≥ 1 | Invariant helper on every `ok` response (examples + every brute-force call) | `qa_common.check_ok` |
| 5 | `used` = Σ value × count, `used` ≤ amount | Same helper | `qa_common.check_ok` |
| 6 | `numCards` = Σ count | Same helper | `qa_common.check_ok` |
| 7 | `wasted` = amount − used, 2 decimals, no float noise | Exact decimal compare, only ≤ 2-decimal inputs (more than 2 is a 400, #42a): 53.3 → 3.3, 53.5 → 3.5, 50.07 → 0.07, 9999.99 → 4.99, 14.99 → 14.99 (below minimum); whole values must be JSON integers | `test_wasted_*` |
| 8 | Optimality, every store × every amount 1..1000 | Own DP: max reachable sum ≤ amount, then min cards for that sum. Compare `used` and `numCards` for all 7,000 cases; below-minimum where the DP says nothing fits | test_bruteforce.py |
| 9-39 | Example rows | One parametrized test per row; ties accept any listed mix | `test_example_row` |
| 40 | below_minimum shape | `cards == []`, `used == 0`, `wasted == amount`, `minCard` = smallest card; rows 15, 16, 21, 26, 29, 30, 38 and the brute-force below-min cases | `check_below_min` |
| 41 | amount missing / null / "" / only spaces → 400 "יש להזין סכום" | Parametrized | `test_amount_missing` |
| 42 | "abc", "53" (numeric string), true, false, [], {}, NaN, Infinity, -Infinity, 1e400 → 400 "יש להזין מספר, למשל 53 או 53.5" | Parametrized; NaN / Infinity sent as raw body text (Python's JSON parser accepts them); `true` must not be read as 1 | `test_amount_not_number` |
| 42a | More than 2 decimals (14.999, 53.001) → 400 not-a-number; 14.99, 53.5 valid | Parametrized rejects; every 2-decimal value 0.01..20.00 accepted (below-minimum store, wasted = amount exactly); a spread of 2-decimal values up to 9999.99 accepted with exact `wasted` | `test_amount_too_many_decimals`, `test_two_decimals_accepted_*` |
| 43 | 0, -5, -0.01 (also -0) → 400 "הסכום חייב להיות גדול מ-0" | Parametrized | `test_amount_not_positive` |
| 44 | brand missing / null / "" / only spaces / not a string → 400 "יש לבחור חנות" | Parametrized | `test_brand_missing` |
| 45 | unknown brand → 404 "החנות לא נמצאה. נסו לרענן את הדף." | "rami-levy", wrong case of a real id, the Hebrew name instead of the id | `test_brand_unknown` |
| 46 | Non-JSON body, or JSON that is not an object → 400 "משהו השתבש בחישוב. נסו שוב.", no crash | Plain text, broken JSON, empty body, `[]`, `53`, `null`, `"x"`, `true`; then a valid request still works | `test_bad_body` |
| 46a | Several invalid fields → exactly one error, order: body → brand missing → amount missing → not a number → ≤ 0 → > 10,000 → unknown brand (404) | One case per adjacent pair in the order, plus dana's two examples (`{}`, `{"brand":"rami-levy","amount":0}`) | `test_error_precedence` |
| 47 | Each example < 2 s | Wall time per request: rows 9-39, 10,000 and near-cap amounts for every store, and almog's former slow cases (יאמי 9991-9999.99, ויקטורי 2086-2089, שופרסל 5425-5428) | `test_example_row`, `test_amount_cap_exactly_10000_valid_and_fast`, `test_hard_large_amounts_*`, `test_former_slow_cases_*` |
| 48 | `pytest` passes and covers the list | Full run of almog's and my tests in `backend/.venv` | run log below |
| 49 | 10000.01, 50000 → 400 cap message; 10000 valid | Parametrized, plus 10000 for every store | `test_amount_cap` |

Extra checks beyond the criteria (reported as Minor unless they break a criterion):
- Card order (API.md v3): `cards` is an array `[{value, count}]`, strictly largest value first, no duplicates, exactly these two keys per item; `[]` below minimum.
- Each `/optimize` success has exactly the documented fields (no internal field such as the solver's `method` leaks).
- Types per API.md: card values, `used`, `numCards`, `minCard` and counts are JSON integers; whole `amount` / `wasted` are sent as integers, not `3.0`; `brand` and `amount` are echoed.
- Hebrew is sent as real UTF-8 characters, not `\uXXXX` escapes (raw bytes checked).
- CORS header on success and on error responses, and the OPTIONS preflight for `POST /optimize` succeeds (otherwise the browser hides the Hebrew error, M3 #20).
- A body over 16 KB → 413, an unknown path → 404 and a wrong method → 405, all in the JSON envelope.
- Every error response has `success: false` and a non-empty Hebrew `error`; no 500 for any input in this plan.
- Unknown routes and wrong methods (GET /optimize) do not return a 500.
- A response to one request does not change the next (no shared state): the same request repeated gives an equally optimal answer.
- CORS header present locally (`ALLOWED_ORIGINS` default `*`); `Access-Control-Allow-Methods` is GET, POST, OPTIONS. The M4 #7 restriction is checked early through `create_app(allowed_origins=...)`: another origin gets no `Access-Control-Allow-Origin`, also on errors and the preflight.
- Solver robustness (DECISIONS 2026-12-22): CBC is forced to fail two ways (returns no proven optimum, or raises), and the DP fallback must give optimal answers for every store × 1..1000 and fast answers near the cap.

## API.md review (2026-12-22)
Reviewed the first version against PRODUCT.md and sent the comments to almog:
- Must fix: #42a (more than 2 decimals → 400) was missing from the error table, and "amount echo rounded to 2 decimals" contradicted it.
- Asked to specify: CORS on error responses and the preflight; a missing or wrong Content-Type; the `/health` envelope; integer echo of whole amounts; `ensure_ascii`.

## M2 results (2026-12-22, API.md v3)
Environment: Windows 11, Python 3.13, `backend/.venv` (flask 3.1.3, flask-cors 6.0.5, pulp 3.3.2 with bundled CBC). Commands run from `backend/`.

**`pytest` (plain command, as the CEO would run it): 357 passed, 0 failed, 175 s.**

| File | Owner | Tests | Result |
|---|---|---|---|
| tests/test_api.py | ella | 172 | all pass |
| tests/test_bruteforce.py | ella | 43 | all pass |
| tests/test_solver.py | almog | 142 | all pass |

**Real HTTP** against `python app.py` on 127.0.0.1:5001 (v3 code): 35/35 checks pass (`/health`, `/brands`, 10 ok cases including the cap and former slow cases, 3 below-minimum, 13 error cases with the CORS header, no Content-Type, 404/405/413, the preflight, 40 concurrent requests all optimal). Response times 14-59 ms. A fresh `PORT=5002 python app.py` also started with debug off and answered correctly; I stopped it afterwards.

**Full 70,000-case sweep** (7 stores × every whole amount 1..10000, through the API, against my DP): 0 non-optimal answers, 0 invariant failures. All 7 stores ran in parallel; one request per store took about 2.05 s, all at the same moment (a machine-wide stall under load). The same amounts alone take 12-29 ms.

| M2 # | Verdict | Evidence |
|---|---|---|
| 1 | PASS | `test_health`, HTTP |
| 2 | PASS | `test_brands_exact_list` (BE is `name` "BE" + `subtitle` "שופרסל פארם", as API.md specifies) |
| 3 | PASS | `check_success` on every success response |
| 4-6 | PASS | `check_ok` on every ok response: examples, 7,000 + 7,000 fallback brute-force calls, 70,000 sweep |
| 7 | PASS | `test_wasted_exact_values`, the 0.01-20.00 sweep, raw JSON text checked |
| 8 | PASS | `test_every_whole_amount_1_to_1000` (7,000 cases) plus the 70,000 sweep |
| 9-39 | PASS | `test_example_row` (31 rows + 2 stress cases), ties accept any listed mix |
| 40 | PASS | `check_below_min` |
| 41, 42, 42a, 43, 44, 45, 46, 46a | PASS | validation and precedence tests (test_api.py), HTTP |
| 47 | PASS | every timed request under 2 s with the machine idle (slowest in the suite about 0.15 s) |
| 48 | PASS | 357 passed with plain `pytest` |
| 49 | PASS | `test_amount_cap`, 10000 valid for every store |

**Not tested by me:**
- gunicorn (it doesn't run on Windows) and anything on Render or Netlify: M4.
- A broken `brands.json` refusing to start: covered only by almog's `test_load_brands_rejects_invalid_file`. I didn't edit `brands.json` to try it.
- A real CBC timeout (5 s limit): the fallback was forced by patching the ILP step, not by a genuinely slow solve.
- Timing on other machines: everything was measured on this one dev machine.

**Found during M2 (all fixed before the verdict):**
- API.md v1 lacked #42a (more than 2 decimals). Fixed in v2, and the code was fixed after my tests caught 8 failures in almog's run.
- Before almog's presolve, יאמי 9999 took 68 s (found by almog; probably related to my first smoke run stalling, but not confirmed). Fixed; now covered by `test_former_slow_cases_*`.
- Process note: API.md v3 changed the response shape after the "ready" note, without telling QA. My tests were updated to v3 and everything was rerun.

## Open bugs
None.

## M3: Frontend test plan (Playwright E2E)

Setup: `e2e/` is its own npm package (`@playwright/test` 1.66, Chromium). The tests run against servers that are already running: the frontend dev server `E2E_BASE_URL` (default http://localhost:5173) and the real backend `E2E_API_URL` (default http://localhost:5001). The tests start and stop nothing. One worker, no retries. How to run: `e2e/README.md`.

Rules:
- Every invalid-input test also asserts that **no `/optimize` request** was sent (request listener).
- The real backend is used unless a test needs a state the backend can't produce on demand. Those use route interception: a slow answer (held request), 400/404/500, a network failure, a non-JSON 502, no answer (fake clock, 90 s), and `/brands` failing or returning a fake store list.
- Hooks: `data-testid` names agreed with alex (final table in `frontend/README.md`). The selected tile is `data-selected="true"` on `store-tile` (a native radio group, so not `aria-pressed`); the invalid field is `aria-invalid`.

| M3 # | Criterion | Test (e2e/tests/…) |
|---|---|---|
| 1 | Matches the approved design | Manual: `layout.spec.ts` saves a screenshot of every state at every test viewport to `e2e/screenshots/`, which I compare by eye with `design/variant-c2.html` / `design/screenshots/` |
| 2 | `/health` once, `/brands` once, nothing hard-coded | `page.spec.ts`: request counts on load (catches React StrictMode double calls); a **fake `/brands`** with an invented store must render and be used in the request; grep of `frontend/src` for store names |
| 3 | `/brands` fails → error + נסו שוב → retry works | `page.spec.ts`: network failure then success; HTTP 500 |
| 4 | No store preselected, one highlight that moves | `page.spec.ts` (`aria-pressed`) |
| 5 | `inputmode="decimal"` | `page.spec.ts` |
| 6 | No quick chips | `page.spec.ts` (no ₪50/₪100/₪200 buttons; only 7 tiles + 2 buttons) |
| 7 | No store → error under the store list, no request | `validation.spec.ts` (position checked) |
| 8 | Empty / spaces → יש להזין סכום, no request | `smoke.spec.ts` |
| 9 | abc, 1e3, 1,000, 1,000.5, 14.999 (+ 53,500, 5a, ₪53, 5..3, 5,,3, 53.001, +5, 0x10) → not a number; 53.50 / 53,50 valid | `validation.spec.ts` |
| 10, 10a | 0, -5, 0.00, -0.01, -0 → > 0 error; 10000.01, 10001, 50000 → max error; no request | `validation.spec.ts` |
| 10b | 53,5 = 53.5; body `{"brand":"shufersal","amount":53.5}` as a JSON number | `validation.spec.ts` (request body for 8 valid inputs incl. `53,05` → 53.05; identical result text) |
| 11 | Both errors at once | `validation.spec.ts` |
| 12 | Editing / picking clears the matching error | `validation.spec.ts` |
| 13 | Enter = חשב (also with invalid input, no native form submit) | `validation.spec.ts` |
| 14 | מחשב..., disabled, double tap → 1 request; waking line after 3 s | `loading-reset.spec.ts`: held request; dblclick + forced 3rd click + repeated Enter → 1 request; waking line hidden at 2.3 s and shown by about 3 s, gone with the result; not shown for a fast answer |
| 15, 16, 18 | שופרסל 53, שופרסל 35 (order, green, בלי בזבוז), יאמי 35 | `smoke.spec.ts` (real backend) |
| 17, 19 | 53.5 → ₪3.50; קינג סטור 10000 → ₪200 ×50, ₪10,000 | `results.spec.ts` |
| 20 | API 400/404/500 text shown; network failure, non-JSON 502 and no answer in 90 s → generic error; button active again | `results.spec.ts` (the 90 s case uses Playwright's fake clock) |
| 21 | Changing store / editing amount removes the result (and the server error) | `results.spec.ts` |
| 21a | Result / below-minimum / server error scrolled into view | `results.spec.ts` at 390×844 **and** 375×667 (where scrolling is actually needed) |
| 22 | 375 px: no horizontal scroll, readable, ₪ in the right order | `layout.spec.ts`: scrollWidth; the ₪ glyph must render left of its digits (Range rects) in used / wasted / below-minimum text, ₪3.50, ₪10,000; text ≥ 12 px and inside the viewport |
| 23, 30a | No logo, no footer, title / subtitle / tab title, `dir=rtl` `lang=he` | `page.spec.ts` |
| 24 | E2E runs 15, 16, 18, 8, 25 against the local backend | `smoke.spec.ts` (`npm run test:smoke`) |
| 25 | Reset after a result → empty page, no request | `smoke.spec.ts` |
| 26 | Reset after both errors / after the server error | `loading-reset.spec.ts` (also after below-minimum, and on the empty page) |
| 27 | Reset while loading; a late answer is ignored | `loading-reset.spec.ts`: held request released after reset (late ok **and** late error), and reset → new calculation → the stale answer arrives late and must not replace the new result |
| 28 | No scroll at 390×844, 1366×657, 1536×730, 1920×945 in every state; 375×667 חשב row above the fold | `layout.spec.ts`: 4 viewports × 10 states (empty, normal, zero waste, ויקטורי 345, שופרסל 285, יאמי 35, both errors, server error, loading with the waking line, stores failed) |
| 29 | Desktop columns: tops aligned, bottoms within 8 px | `layout.spec.ts`: 3 desktop viewports × 10 states (`form-column`, `result-column`) |
| 30 | Pointer cursor; not on disabled חשב | `layout.spec.ts` (tiles, חשב, איפוס, נסו שוב; text cursor on the field) |
| 31 | Requests only to own origin + API; Heebo in `dist/` | `assets.spec.ts`: request origins over load and 2 calculations; a Heebo FontFace is loaded; `frontend/dist` font files and no CDN URLs (needs a build) |

Extra (beyond the criteria): "מה לקנות ב-BE" hyphen; every gift card shows "כרטיס מתנה" and the store name; ויקטורי 14.99 below-minimum shows ₪14.99; editing the amount mid-request must not leave a result for the old amount.

Agreed `data-testid` hooks: `page-title`, `page-subtitle`, `form-column`, `result-column`, `store-list`, `store-tile` (+ `data-store-id`, `data-selected`), `store-error`, `stores-load-error`, `stores-retry`, `amount-input` (+ `aria-invalid`), `amount-error`, `calc-button`, `reset-button`, `waking-line`, `result-area` containing one of `result-empty` / `result-ok` / `result-below-min` / `result-server-error`; inside: `result-heading`, `gift-card` (+ `data-value`) with `gift-card-count`, `summary-used`, `summary-wasted` (+ `data-zero`), `summary-count`, `below-min-body`, `below-min-wasted`.

Also asked of alex: guard `/health` and `/brands` against the StrictMode double call (#2); implement the 90 s timeout and the 3 s timer with `setTimeout` so the fake clock controls them; say who runs `npm run build` for #31. Settled by alice: ella may run `npm run build` / `npm run preview` in `frontend/` (generated `dist/` only; no edits to `frontend/src` or config). alex also builds before "ready". The :5001 backend runs as a background task in alice's session and must not be stopped.

## M3 results (2026-12-22)
Code under test: `frontend/` as frozen by alex (last source change 20:55), backend API v3 on :5001. Chromium 1260 and WebKit 27.2 (Playwright 1.66.1), Windows 11.

| Run | Target | Result |
|---|---|---|
| Official, Chromium | Vite dev server :5173 + real backend :5001 | **165/165 passed** (3.4 min, ended 21:09) |
| Production build, Chromium | my own fresh `npm run build`, served by `vite preview` on :4180 (stopped afterwards) | **165/165 passed** (2.9 min) |
| WebKit (Safari engine) | dev server :5173 + :5001 | **165/165 passed** (5.9 min) |
| alex's own checks | `npm test` (9 unit tests), `npm run lint` | pass |

The build has the five Heebo woff2 files in `dist/assets` and no CDN URLs.

| M3 # | Verdict | Evidence |
|---|---|---|
| 1 | PASS (manual) | Compared by eye with `design/screenshots/c2-*`: 1366×657 normal, 1366×657 both errors, 390×844 ויקטורי 345, 390×844 below minimum. They are the same layout, colours, copy and sizes. alex reports a 0-pixel diff for 11 states × 4 viewports; I didn't repeat the pixel diff. |
| 2 | PASS | 1× /health, 1× /brands on load (dev server, so the StrictMode guard works); a fake `/brands` renders and is used; no store names in `frontend/src` app code |
| 3, 4, 5, 6 | PASS | page.spec.ts (#5 is the `inputmode` attribute only, see "not tested") |
| 7-13, 10a, 10b | PASS | validation.spec.ts: every invalid input sends 0 requests; `53,5` sends `{"brand":"shufersal","amount":53.5}`; `1,000` and `53,500` → not a number (dana's update) |
| 14 | PASS | 1 request for a double tap, a forced 3rd click and repeated Enter; waking line hidden at 2.3 s and shown at about 3 s |
| 15-19 | PASS | real backend |
| 20 | PASS | 400/404/500 texts, network failure, non-JSON 502, 90 s timeout (fake clock) |
| 21, 21a | PASS | stale result / server error removed; result, below-minimum and server error scrolled into view at 390×844 and 375×667 |
| 22 | PASS | no horizontal scroll at 375 px; ₪ renders left of its digits; text ≥ 10 px (the approved design's smallest labels are 10-11 px) |
| 23, 30a | PASS | |
| 24 | PASS | `npm run test:smoke`: 5/5 |
| 25, 26, 27 | PASS | including a late ok **and** a late error after reset, and a stale answer arriving after a new calculation |
| 28 | PASS | 4 viewports × 10 states, scrollHeight ≤ viewport; 375×667 חשב row above the fold (also with both errors) |
| 29 | PASS | 3 desktop viewports × 10 states: tops within 2 px, bottoms within 8 px |
| 30 | PASS | pointer on tiles, חשב, איפוס, נסו שוב; disabled חשב not pointer |
| 31 | PASS | dev and production build: requests only to the page origin and :5001; a Heebo FontFace loaded; `dist/` font files |

**Not tested:**
- A real phone: the numeric keyboard (#5, attribute only) and iOS Safari itself. WebKit on Windows is the closest stand-in.
- Firefox.
- A real 90-second wait (#20 uses the fake clock).
- The real Render cold start and the live URLs: M4.

**Bugs:** none found in the product. My first dry run had 5 failures, all of them mistakes in my own tests, which I fixed: 2 tests named a local variable the same as a helper, the store-name grep scanned a unit-test file, an invented 12 px floor (lowered to 10 px), and a Backspace with the caret at position 0. A process note: alex's first "ready" listed hook names that then changed again at 20:55, so I asked for a freeze before the official run, and alex confirmed it.

## Open bugs (M3)
None.

### M3 rerun after #3a (2026-12-22, 21:42-21:55)
Code under test: `frontend/` frozen by alex. `App.jsx` and `StorePicker.jsx` were last changed at 21:41: a single `waking-line` under the buttons, shown for a calculation or a `/brands` load over 3 s, which matches PRODUCT.md M3 #3a and 6.5. Backend: `app.py` at 21:38 (almog's CORS normalisation).

| Run | Result |
|---|---|
| Chromium, dev server :5173 + backend :5001 | **178/178 passed** (3.9 min) |
| Chromium, fresh `npm run build` on :4180 | **178/178 passed** (3.8 min) |
| Backend `pytest` (my tests + almog's incl. test_deploy.py) | **384 passed** (4.8 min) |
| Live-smoke rehearsal (build on :4180, backend `ALLOWED_ORIGINS=http://localhost:4180/` with a trailing slash) | **20/20 passed** |

New since the first M3 PASS, and passing:
- #3a: hidden at 2.3 s, visible at about 3 s, under the button row, one element, skeleton tiles visible, gone when the stores or the load error appear; retry shows it again; a fast load shows no line.
- 6.5: reset at 1 s of a slow load → the line still appears at 3 s; reset at 4 s → it stays.
- #3: `/brands` with no answer for 90 s → load error + נסו שוב, line hidden (fake clock).
- #28/#29 in the "stores waking" state at all 4 viewports.

**M3 verdict: PASS** (all criteria including #3a). Not rerun on WebKit after #3a; the 21:09 WebKit run passed 165/165.
Note: alex's "ready" message described a separate `brands-waking-line` in the store card. The frozen code (21:41) uses the single `waking-line`, as PRODUCT.md requires. The message was out of date, and the code is right.

## M4: Deploy test plan (preparation step, 2026-12-22)
Planned URLs: site `https://cibus-optimizer.netlify.app`, API `https://cibus-optimizer-api.onrender.com`.

Live runs use the same e2e/ package with environment variables (localhost stays the default):
```
E2E_BASE_URL=https://cibus-optimizer.netlify.app E2E_API_URL=https://cibus-optimizer-api.onrender.com npm run test:live
E2E_BASE_URL=... E2E_API_URL=... npm run test:coldstart     # only after 15+ min of backend idle
```
- `test:live` runs `tests/live.spec.ts` on two phone profiles (Pixel 7, Chromium; iPhone 13, WebKit). It makes real requests only: no route mocks, no fake clocks, no timing tests that depend on mocks. It first wakes the backend (polls /health for up to 90 s).
- The full local suite (`chromium`, `webkit` projects) refuses to run when `E2E_BASE_URL` isn't localhost (0 tests), so its mocks and timing checks can't be pointed at the live site by mistake.
- Local rehearsal on 2026-12-22 against the production build on :4180, with the backend restricted to `ALLOWED_ORIGINS=http://localhost:4180`: **20/20 passed** (10 tests × 2 phone profiles). The HTTPS / redirect checks in #4 only apply to non-local URLs, so they weren't exercised.

| M4 # | Criterion | Check |
|---|---|---|
| 1 | Nothing pushed or deployed before CEO approval | Process: `git log` (no commits), `git remote -v` (none), no Render/Netlify service. Checked before every step. **2026-12-22: holds** (git initialised on `main`, no commits, no remote). |
| 2 | Repo has no secrets, `.env`, `node_modules`, venvs | Pre-push list: `git -c core.excludesFile=/dev/null ls-files --others --exclude-standard` (exactly what `git add .` would add, using only the repo's `.gitignore`), scanned for forbidden paths, secret patterns and local paths. Repeated right before the first commit, and on the pushed tree with `git ls-files`. Result below. |
| 3 | Render `/health` → 200 | live.spec.ts `#3` (also checks the https URL) |
| 4 | Netlify URL over HTTPS, all 7 stores | live.spec.ts `#4` (also: plain http redirects to https; tab title) |
| 5 | Phone: שופרסל 53, יאמי 35, empty amount | live.spec.ts `#5` × 3 on Pixel 7 and iPhone 13 profiles. The CEO's own phone stays a manual check at the demo. |
| 6 | Cold start: result within 60 s; never more than 3 s without a message | live.spec.ts `@coldstart`: from page open, polls every 250 ms; fails if the stores or the result take longer than 60 s, or if any wait (store load or calculation) runs past 3.8 s without the waking line. It refuses to count a warm backend as a pass. Must run after 15+ min idle. |
| 7 | CORS: Netlify origin only | live.spec.ts `#7`: the site origin is allowed (200, 400, preflight); example.com, the http↔https swap and `<site>.evil.com` get no ACAO. Local review below. |
| 8 | A push to main redeploys both | Manual after the first approved push: a trivial commit, then check the Render and Netlify deploy logs start on their own, then rerun `test:live`. Config: render.yaml `autoDeploy: true`; Netlify builds on push by default. |
| 9 | Only Netlify + Render requests; Heebo from Netlify | live.spec.ts `#9`: request origins over load and a calculation; every font request comes from the site origin and one is Heebo |
| 10 | Awake backend: יאמי 9999, קינג סטור 10000, ויקטורי 345 each < 5 s | live.spec.ts `#10` × 3: timed from the test machine (includes the network), with correct used / card counts (9990/27, 10000/50, 345/4) |

### Local CORS review for #7 (2026-12-22)
I ran `python app.py` with `ALLOWED_ORIGINS=https://cibus-optimizer.netlify.app` over real HTTP (then stopped it), plus `create_app()` edge cases:
- **PASS.** The Netlify origin gets `Access-Control-Allow-Origin` on 200, 400, 404, `/brands`, unknown paths and the preflight (`GET, OPTIONS, POST`, `content-type`). `https://example.com`, `http://` (not https), `…netlify.app.evil.com`, `evil-cibus-optimizer…`, deploy previews, `null` and `http://localhost:5173` get none, also on errors and the preflight.
- Minor (sent to almog): a trailing slash in `ALLOWED_ORIGINS` (`https://cibus-optimizer.netlify.app/`) blocks the real site completely. render.yaml is correct today; the risk is a hand edit in the Render dashboard.
- Minor (sent to almog): an empty or unset `ALLOWED_ORIGINS` allows every origin. Fine locally, but a lost env var on Render would fail #7 silently. The live #7 test would catch it.
- Note: no `Vary: Origin` (single literal origin), and requests without an `Origin` header get the site's ACAO. Both harmless here.
- Note: Netlify deploy previews and branch deploys can't call the API (by design: "Netlify origin only").

### Cold-start gap found in the pre-check (2026-12-22)
On a cold start `/brands` waits too, so the page showed only skeleton tiles with no message for the whole wake-up (reproduced locally: `/health` and `/brands` held, 1/5/12 s, no text). The waking line only existed for חשב. Reported to dana (Major against #6) → dana added **M3 #3a** and reworded **M4 #6**. alex is implementing it. My first look at alex's work in progress (21:36) showed a second line in the store area (`brands-waking-line`) instead of the existing line under the buttons that #3a specifies. Sent to alex.
Resolved by dana: the hook is the existing `waking-line` under the buttons (not `brands-waking-line`). Reset while the stores load does not hide it: the line stays, or still appears at 3 s (PRODUCT.md 6.5). `/brands` also gets a 90 s limit, then the load error.

### Pre-push check for #2 (2026-12-22, before alice's review)
`git add .` would add **85 files**: root 4 (`.gitignore`, `README.md`, `netlify.toml`, `render.yaml`), backend 13, design 15, docs 6, e2e 14, frontend 33.
- No `.env` files (only `backend/.env.example` and `frontend/.env.example`, which hold names and local defaults, no secrets).
- No `node_modules`, `.venv`, `__pycache__`, `.pytest_cache`, `dist`, `.vite`, `test-results*`, `playwright-report`, `e2e/screenshots`, `.playwright-mcp`.
- A secret-pattern scan (API keys, GitHub/Slack/Google/AWS tokens, private keys, `password=` style assignments) found nothing.
- No local machine paths. The only identifiers are the CEO's GitHub repo names in ARCHITECTURE.md / STATUS.md.
- Largest files: design/vendor/lucide.min.js 358 KB, design/vendor/tailwind-browser.js 287 KB (M1 offline assets), frontend/package-lock.json 123 KB.
- Ignored on purpose, to confirm with the CEO: `design/screenshots/` (62 PNGs, 5.4 MB; the M1 #17 screenshot deliverables).
- Re-audited on alice's `git add -A --dry-run` list (85 files, identical to mine; lockfiles resolve only from registry.npmjs.org): **PASS for the tree at that moment.** alice confirmed that leaving out `design/screenshots/` is intended (logged in DECISIONS.md).
- Final go or no-go: after almog's CORS fix and alex's freeze, the list was redone together with the full M3 rerun.

### Final pre-push check (2026-12-22, 21:55): GO
- `git add -A --dry-run`: 85 files, identical to the previous audit. No `.env` (only the two `.env.example`), no `node_modules` / `.venv` / `dist` / test output / reports / screenshots / `.playwright-mcp` / `.claude`. The secret scan is clean, there are no local paths, and the lockfiles resolve only from registry.npmjs.org.
- #1: `main` has no commits and no remote.
- almog's CORS hardening verified: trailing `/`, uppercase and surrounding spaces in `ALLOWED_ORIGINS` are normalised (the site is allowed, example.com is not); `…/path`, a bare host or a non-URL makes the app refuse to start. An unset value is still `*` (local default), but on Render (env `RENDER` set) the app now logs a WARNING (verified; no warning locally). render.yaml sets the value, and live #7 checks it. Both CORS Minors are closed.

### After the push (2026-12-22)
- **#1: PASS.** alice pushed only after the CEO approved the public repo and the push: `main` at `365ec34`, remote `github.com/Amit-Bruhim/Cibus-Optimizer`.
- **#2: PASS on the published tree.** `git ls-tree -r origin/main` gives 85 files, identical to the audited list. No forbidden paths. `git grep` on `365ec34` finds no secret patterns and no local paths. The commit author email is the GitHub noreply address.
- Not yet pushed: later edits to docs/QA.md and docs/DECISIONS.md (next push).

- Still to do after the push (live): `npm run test:live` (#3, #4, #5, #7, #9, #10), `npm run test:coldstart` after 15+ min idle (#6), and the #8 redeploy check.

### Live smoke (2026-12-22, 22:11:46-22:12:24): PASS
`npm run test:live` against https://cibus-optimizer.netlify.app and https://cibus-optimizer-api.onrender.com, on the Pixel 7 (Chromium) and iPhone 13 (WebKit) profiles: **20/20 passed** (37.4 s). The backend was already awake (0.5 s / 0.3 s).
- **#3 PASS:** `/health` 200.
- **#4 PASS:** HTTPS, all 7 stores, and http redirects to https.
- **#5 PASS** (3 phone flows on each device): שופרסל 53 → 1 × ₪50, wasted ₪3; יאמי 35 → below-minimum state; an empty amount → יש להזין סכום, with no request sent.
- **#7 PASS:** the Netlify origin gets ACAO on 200, on 400 and on the preflight. example.com, the http/https swap and `<site>.evil.com` get none.
- **#9 PASS:** the page only touches the site origin and the API, and Heebo is served from the site origin.
- **#10 PASS** (awake, Pixel / iPhone): yummy 9999 at 264/288 ms, king 10000 at 272/242 ms, victory 345 at 877/448 ms. All are under 5 s.
- Not covered here: #6 (cold start, run after 15+ min idle) and #8 (next approved push).
- Real phone: the CEO checked the live site on their own phone and it passed (reported by alice, 2026-12-22). I did not run that check myself.

### #6 cold start, first attempt (2026-12-22, 22:30): INCONCLUSIVE (not a cold start)
The backend was idle from my side since 22:12:24. The run failed with "stores loading: no message at 8.8 s", but the trace shows that no cold start took place, so this counts as no result, not as an app bug:
- Render was warm. `/health` answered in 0.08 s (server wait) and `/brands` in 0.09 s. Something reached the backend between 22:12 and 22:30, most likely the CEO's phone check.
- The 8.8 s of silence was the page itself. The HTML's first byte came about 8 s after navigation, and the JS bundle was only requested after that. No app can show a message before its bundle has loaded. (Corrected at 22:58: at first I blamed a Netlify edge cache miss. The trace shows the request left the browser late, and the network part took only 0.7 s; see "Page delivery" below.)
- Two flaws in my test, now fixed in `e2e/tests/live.spec.ts`:
  - The silence clock started at navigation. It now starts when the app has rendered into `#root`.
  - "Not a cold start" was judged by the total time, so the slow page load hid a warm backend. It is now judged by the API's own answer times: inconclusive unless one took 3 s or more.
  - Also closed: a race where the line hides at the moment the stores or the result land.
- Rehearsed locally on a warm backend (Pixel 7 and iPhone 13 profiles): it correctly reports "Not a cold start", with no false silence.
- Note for #9: the live HTML holds a Netlify-injected HTML comment (a marketing link to netlify.new). It is a comment only, with no request and no script, so #9 still holds. My new #9 live check (`e2e/tests/live-layout.spec.ts`) fails on any `/.netlify/` script, `/.netlify/` request or element outside `#root`.
- Next: rerun #6 after 15+ min with no traffic to the site or the API, after the next push and the #8 check.

### After the push of eb2651a (2026-12-22, 22:42-22:56)
- **#6 cold start: PASS** (22:52:31, Pixel 7 profile, one run). Nothing had touched the backend since 22:30:14, and Render did not redeploy (see #8), so it really was cold. `/health` and `/brands` took 13.4 s. The waking line showed. Once the app was on screen (8.4 s), no wait went over 3 s without a message. Stores came at 22.0 s, and the שופרסל 53 result (₪50 x1) at 22.5 s, under the 60 s limit.
- **test:live: 32/32 PASS** (22:54-22:56, Pixel 7 and iPhone 13):
  - #3, #4, #5 x3, #7, #9 and #10 x3 pass. Awake timings were 0.26-0.29 s.
  - **#9 re-check after the badge removal: PASS.** No `/.netlify/` script or request, and nothing outside `#root`. The Netlify HTML comment stays (dana, DECISIONS.md).
  - **M3 #28 on live: PASS.** No vertical or horizontal scroll at 390x844, 1366x657, 1536x730 and 1920x945, in empty, normal, zero waste, ויקטורי 345, שופרסל 285, יאמי 35 and both errors. At 375x667 the חשב row is above the fold on load and with both errors. The four mocked states stay covered by the local suite (gap accepted by dana).
- **#8 auto-redeploy: NOT VERIFIED.** eb2651a changed only README, images/, docs/ and e2e/.
  - Render: GitHub shows a Render deployment for 365ec34 but none for eb2651a, 14 min after the push. The backend was still cold at 22:52, so no new instance started. With `rootDir: backend`, Render only auto-deploys when files under `backend/` change.
  - Netlify: there is no public signal (no deploy id in the headers, no GitHub status), and the bundle would be identical either way. Its base is `frontend/`, which this push didn't touch either.
  - Asked dana whether #8 means "the service whose folder changed redeploys". Asked alice for the Render and Netlify dashboard entries for eb2651a. The real check needs a push that touches `backend/` and `frontend/`.
- **Page delivery (dana's request; not an M4 criterion):**
  - Normal visits are fast. curl first byte was 0.2-0.4 s (10 tries). Ten fresh-browser visits (Chromium and WebKit, with the API blocked so the backend stayed idle) loaded fully in 0.35-1.1 s. Every page in the post-push suite opened within its 1.4-2.7 s tests.
  - The slow case: the first page of a test run after a long idle took about 8 s to its first byte. That happened at 22:11 (#4, 8.7 s), 22:30 and 22:52 (first byte 7.79 s, first paint 8.40 s).
  - In the 22:30 trace the request left the browser late, while the network part took only 0.7 s. That points to this machine, which is short on memory, rather than Netlify. Not proven yet: #6 now also logs when the request was sent, and a real phone on mobile data would settle it.
- **#8 decision (dana, 22:58):** a push redeploys each service whose folder changed, with no manual steps. A docs-only push may skip both (PRODUCT.md M4 #8 reworded). There will be no dummy push. The evidence will be dashboard confirmation from alice and the CEO: auto-deploy on main, Render root = `backend`, Netlify base = `frontend`. eb2651a skipping Render is consistent with this rule. **#8 stays open until that confirmation arrives.** Future cold runs keep logging when the page request leaves the browser.
- **M4 accepted by dana (2026-12-22).** #8 was accepted on alice's GitHub evidence: Render deployed 365ec34 and skipped the docs-only eb2651a. **Open follow-up for QA:** on the next push that touches `frontend/` or `backend/`, confirm that the matching service redeploys with no manual steps. Netlify needs it most, since it posts no commit statuses. For Netlify, check that the bundle hash changes (or the dashboard shows a deploy); for Render, check for a GitHub deployment on that commit. If either doesn't redeploy, log a bug.
