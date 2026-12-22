# Frontend: שארית חכמה

React 19 + Vite 6 + Tailwind v4. It reproduces the approved design `design/variant-c2.html` and talks to the API in `docs/API.md` (v3).

## Run
```
cd frontend
npm install
npm run dev        # http://localhost:5173 (needs the backend on http://localhost:5001)
npm run build      # → dist/
npm run preview -- --port 5173   # serve the production build
npm run lint
npm test           # unit tests for amount parsing and number formatting (node --test)
```
API URL: `VITE_API_URL` (default `http://localhost:5001`). See `.env.example`; put local overrides in `.env.local`.

Node: Vite 6 is pinned because this machine has Node 22.11 (Vite 7+ needs 22.12+).

## Layout
- `src/App.jsx`: page state. It loads the stores and pings the backend, validates the form, runs the request (abort + request id, so a reset or edit drops a late answer), shows the "waking up" line after 3 s, and scrolls the result into view.
- `src/components/`: `StorePicker`, `AmountField`, `ResultPanel` (empty / loading / ok / below / error), `GiftCard`, `Money`, `FieldError`, `StoreIcon`.
- `src/lib/`: `copy.js` (Hebrew copy and limits), `parse.js` (amount parsing), `format.js`, `api.js`, `cardSize.js`, `cn.js`.
- Fonts: `src/assets/fonts/` (Heebo, served from our own origin).
- lucide-react is pinned to 0.469.0, the same icon set as the design mockups.

## Deploy (Netlify)
Config: `netlify.toml` at the repo root (not in this folder).
- Build: base `frontend`, command `npm run build`, publish `dist` (= `frontend/dist`).
- Node: `NODE_VERSION = "22"` (latest 22.x LTS, ≥ 22.12). Don't add `.nvmrc` or `.node-version` here, because Netlify would let them override it.
- **API URL:** `VITE_API_URL = "https://cibus-optimizer-api.onrender.com"` in `netlify.toml` → `[build.environment]`. This is the one line to change if the Render service URL differs. Vite bakes it into the JS at build time, so a change needs a new deploy. The `netlify.toml` value wins over a value set in the Netlify UI.
- The backend must allow the Netlify origin in CORS: Render env `ALLOWED_ORIGINS` = the Netlify URL (almog, `render.yaml`).
- No secrets: the API URL is public. `.env.local` files are git-ignored, and only `.env.example` is committed.

Check a production build locally against the Render URL (PowerShell):
```
$env:VITE_API_URL = "https://cibus-optimizer-api.onrender.com"; npm run build; Remove-Item Env:VITE_API_URL
```
`dist/` then contains no `localhost` (checked 2026-12-22: the only absolute URL it requests is the Render API). Run `npm run build` again without the variable before testing locally.

After the first deploy (PRODUCT.md M4):
- the site loads over HTTPS with all 7 stores;
- שופרסל 53 gives ₪50 ×1 and "בוזבז ₪3";
- the network log shows only the Netlify origin and the Render API, and Heebo comes from Netlify.

## Test hooks (`data-testid`, agreed with ella)
| Hook | Element |
|---|---|
| `page-title`, `page-subtitle` | header |
| `form-column`, `result-column` | the two columns (desktop balance, M3 #29) |
| `store-list` | store group; `data-status` = `loading` / `ready` / `error` |
| `store-tile` | store tile (label), `data-store-id` = the `/brands` id, `data-selected` = `true`/`false`; the radio inside is `:checked` |
| `store-skeleton`, `stores-load-error`, `stores-retry` | store list loading / failed / retry button |
| `store-error`, `amount-error` | inline errors (`hidden` when there is none) |
| `amount-input` | `inputmode="decimal"`, `aria-invalid="true"` when in error |
| `calc-button`, `reset-button`, `waking-line` | buttons and the "waking up" line under them: `hidden` until a calculation (M3 #14) or the `/brands` load (M3 #3a) has taken 3 s. איפוס hides it only for a calculation |
| `result-area` | always present; `data-state` = `empty` / `loading` / `ok` / `below` / `error` |
| `result-empty`, `result-loading`, `result-ok`, `result-below-min`, `result-server-error` | exactly one of them, inside `result-area` |
| `result-heading`, `gift-card` (`data-value`, `data-count`), `gift-card-value`, `gift-card-count`, `summary-used`, `summary-wasted` (`data-zero`), `no-waste`, `summary-count` | inside `result-ok` |
| `below-min-body`, `below-min-wasted` | inside `result-below-min` |

Timers are plain `setTimeout` (3 s waking line, 90 s request timeout + `AbortController`), so Playwright's `page.clock` can fast-forward them.
