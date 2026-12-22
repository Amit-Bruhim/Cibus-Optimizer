# שארית חכמה: Cibus Card Optimizer

Turns leftover Cibus balance into store gift cards with the least money wasted. When there's a tie, it picks the fewest cards.

Pick a store and type how much is left. The app shows which fixed-value gift cards to buy, how much of the balance is used, and how much is wasted.

## How it works
Each store sells gift cards only in fixed values. The backend solves a small **integer linear program** with PuLP + CBC:

- **Variables:** `n_c ∈ ℤ≥0`, the number of cards bought of each value `c`
- **Constraint:** `Σ c·n_c ≤ B`, where B is the leftover balance
- **Objective (maximize):** `Σ c·n_c − (1/M)·Σ n_c`, with `M = ⌊B / min card⌋ + 1`. Using one more shekel always beats saving a card.

Presolves (gcd scaling, dominance bounds) keep every amount up to ₪10,000 well under a second. If CBC doesn't prove the answer optimal in time, an exact dynamic-programming fallback runs instead.

## Stack
| Part | Tech | Hosted on |
|---|---|---|
| `backend/` | Python, Flask, PuLP 3.3.2 (CBC) | Render (free web service, `render.yaml`) |
| `frontend/` | React 19, Vite 6, Tailwind v4, lucide-react, motion | Netlify (`netlify.toml`) |
| `e2e/` | Playwright | local |
| `design/` | Static design mockups (the approved look is `variant-c2.html`) | n/a |

Store card values live only in `backend/brands.json`.

## Run locally
Backend (terminal 1):
```
cd backend
python -m venv .venv
.venv\Scripts\activate        # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python app.py                 # http://localhost:5001
```

Frontend (terminal 2):
```
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Tests:
```
cd backend && python -m pytest -q        # solver + API
cd e2e && npm install && npm test        # browser E2E (needs both servers running)
```

## API
`POST /optimize` `{"brand": "shufersal", "amount": 53}` →
```json
{"success": true, "data": {"status": "ok", "brand": "shufersal", "amount": 53,
  "cards": [{"value": 50, "count": 1}], "used": 50, "wasted": 3, "numCards": 1, "minCard": 15}}
```
See [`docs/API.md`](docs/API.md) for every endpoint and error.

## Docs
`docs/` holds the product spec, architecture, decisions, API and QA notes.

---
A personal project. It is not affiliated with Cibus or Pluxee.
