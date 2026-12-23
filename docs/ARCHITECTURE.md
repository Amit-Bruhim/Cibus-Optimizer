# Architecture: Cibus Card Optimizer

Owner: Alice (team lead). Based on the plan the CEO approved on 2026-12-21.

## What it is
One-page Hebrew web app: pick a store, enter the leftover Cibus amount, get the best mix of fixed-value gift cards.
Primary goal: waste the least money. Secondary goal: use the fewest cards. Solved as an ILP with PuLP (CBC), the same approach as the CEO's
`Amit-Bruhim/Rummikub-Champion` repo (`src/solver/core.py`, `src/solver/app.py`).

## Stack
| Part | Tech | Hosting |
|---|---|---|
| Backend | Python 3.13, Flask, flask-cors, PuLP, gunicorn, pytest | Render free web service (CEO's own account) |
| Frontend | React 19 + Vite + Tailwind v4, lucide-react, clsx + tailwind-merge, motion (Framer Motion) | Netlify (CEO's existing account) |
| Font | Heebo (Google Fonts) | |

## Repo layout and owners
| Path | Owner | Contents |
|---|---|---|
| `docs/ARCHITECTURE.md`, `docs/STATUS.md` | alice | this file, progress |
| `docs/PRODUCT.md` | dana | product spec and acceptance criteria |
| `docs/DECISIONS.md` | dana (product section), alice (technical section) | decision log |
| `docs/API.md` | almog (alex reviews) | HTTP contract |
| `docs/QA.md` | ella | test plan and results |
| `design/` | alex | M1 static mockups + screenshots |
| `frontend/` | alex | Vite React app |
| `backend/` | almog | Flask app, solver, `brands.json` |
| `backend/tests/` | almog (unit), ella (adds API and edge cases) | pytest |
| `e2e/` | ella | Playwright end-to-end checks |
| `render.yaml`, `netlify.toml` | almog / alex respectively | deploy config (M4) |

## Backend design
- `backend/solver.py`: `CardSolver.solve(cards: list[int], amount: int) -> dict`.
  - Variables `n_c ∈ ℤ≥0` (the customer can buy any number of each card; internally, exact dominance bounds are applied, see below). Constraint `Σ c·n_c ≤ B`, where B = floor(amount).
  - Maximize `Σ c·n_c − (1/M)·Σ n_c`, with `M = ⌊B/min_c⌋ + 1`, so used money always dominates card count.
  - `pulp.PULP_CBC_CMD(msg=0, timeLimit=…)`. Only an "Optimal" status is accepted; anything else falls back to an exact DP with the same rule.
  - Exact presolves (almog, 2026-12-22):
    - divide the card values and B by the gcd of the cards
    - dominance upper bounds: if k copies of a card can be replaced by fewer cards with the same total, then n_c ≤ k−1. This never cuts off an optimal mix, and was verified against a DP for all 7 stores × B = 1..10,000.
    - Worst-case solve ≈ 0.3 s, down from 68 s for יאמי 9999.
  - PuLP is pinned to 3.3.2, which bundles CBC. PuLP 4.x would need `pulp[cbc]` plus COIN_CMD.
  - If B < min card, skip the solver and return `below_minimum`.
- `backend/brands.json`: the single source of brand data (ids, Hebrew names, card values, display colour).
- `backend/app.py`: `GET /health`, `GET /brands`, `POST /optimize`.
  - Response shape: `{success, data}` / `{success:false, error}`, the same as Rummikub's `app.py`.
  - Error messages in Hebrew.
  - Port from `PORT` (default 5001).
  - CORS origins from env `ALLOWED_ORIGINS` (default `*` locally).
- `wasted = amount − used`, always returned (it may include the agorot fraction of the amount).

## Frontend design
- One page, `dir="rtl"`, `lang="he"`, all text in Hebrew, mobile-first, Cibus-inspired palette.
  - Colours only: no Cibus logo and no "official Cibus" wording.
- API base URL from `VITE_API_URL`.
- Calls `/health` on load (wakes Render).
- Imports the store list from `../backend/brands.json` at build time, so the stores show instantly even while the Render backend sleeps. Nothing about brands is hard-coded in `frontend/src`. Netlify's `ignore` rule in `netlify.toml` rebuilds the site when `frontend/` or `backend/brands.json` changes.
- Three result states: normal (gift cards + used/wasted/count), below-minimum (amber warning card), input error (inline red).
- Client-side validation mirrors the backend: the amount must be a number > 0.

## Conventions
- Python: snake_case, type hints, no global mutable state except the loaded brands.
- JS: function components, hooks, Tailwind utility classes, components in `frontend/src/components/`.
- Commits and pushes only after CEO approval.

## How to run (local)
- Backend:
  ```
  cd backend
  python -m venv .venv
  .venv\Scripts\activate       # PowerShell: .venv\Scripts\Activate.ps1
  pip install -r requirements.txt
  python app.py                # → http://localhost:5001 (keeps this terminal busy)
  pytest                       # in a second terminal; the full suite takes ~3 min
  ```
  For full details, see `backend\README.md`.
- Frontend:
  ```
  cd frontend
  npm install
  npm run dev            # → http://localhost:5173
  ```
  Set `VITE_API_URL=http://localhost:5001` in `frontend/.env.local`.

## Deployment (M4, needs CEO)
- Render: Blueprint from `render.yaml`. rootDir `backend`, build `pip install -r requirements.txt`, start `gunicorn app:app`.
- Netlify: `netlify.toml` with base `frontend`, command `npm run build`, publish `dist`. Env `VITE_API_URL` = the Render URL.
- GitHub repo `Amit-Bruhim/Cibus-Optimizer`. Folder rename `empty` → `cibus-optimizer` at M4 (CEO approval).
