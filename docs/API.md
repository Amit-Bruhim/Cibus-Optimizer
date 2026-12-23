# API: Cibus Card Optimizer

Owner: almog (backend). Reviewers: alex (frontend), ella (QA). Last updated: 2026-12-22.
Related: `docs/PRODUCT.md` (rules and copy), `docs/ARCHITECTURE.md` (design).

> **Version 3 (2026-12-22).** `cards` in `POST /optimize` is an ordered array `[{"value": int, "count": int}]`, largest value first, and `[]` below the minimum. The v2 `{"50": 1}` map and the `breakdown` field no longer exist. Details are in the changelog at the bottom.

## General
- Base URL: local `http://localhost:5001` (env `PORT`). In production it is the Render URL, which the frontend reads from `VITE_API_URL`.
- Requests and responses are JSON, UTF-8. Hebrew text is sent as real characters, not `\uXXXX` escapes.
- **Every response has the same envelope** (the same as Rummikub-Champion):
  - Success: `{"success": true, "data": ...}`
  - Failure: `{"success": false, "error": "<Hebrew message from PRODUCT.md section 7>"}`
- Auth: none. Every endpoint is public and read-only. Nothing is stored.
- CORS: allowed origins come from env `ALLOWED_ORIGINS`, a comma-separated list (for example `https://x.netlify.app`). If it is unset, the default is `*` for local work. A request from an origin that isn't listed gets no `Access-Control-Allow-Origin` header.
  - CORS headers are sent on every response, **including errors** (400/404/413/500), so the browser lets the frontend read the Hebrew `error`.
  - The `OPTIONS` preflight for `POST /optimize` with `Content-Type: application/json` is answered with 200, `Access-Control-Allow-Methods: GET, OPTIONS, POST` and `Access-Control-Allow-Headers: content-type`.
- `Content-Type`: the client should send `application/json`. The server parses the body as JSON whatever the header says. A missing or wrong header is not an error in itself.
- **Numbers:**
  - Card values, `used`, `numCards`, `minCard` and card counts are JSON integers.
  - `amount` (an echo) and `wasted` have at most 2 decimals (agorot). A whole value is sent as an integer (`3`, not `3.0`). A fractional value has no float noise (`3.3`, never `3.2999999999`). The client formats them for display (`₪3.50`, `₪1,000`); the API never sends formatted strings.

## GET /health
Warm-up and liveness ping. The frontend calls it once on page load to wake Render. Only the status code matters.

Response `200`:
```json
{"success": true, "data": {"status": "ok"}}
```

## GET /brands
All stores, in display order (PRODUCT.md section 4). The data comes from `backend/brands.json`, which is the only place store data lives. The website does not call this endpoint: it builds the same file into the page (DECISIONS.md, 2026-12-23).

Response `200`:
```json
{
  "success": true,
  "data": [
    {"id": "be",        "name": "BE",           "subtitle": "שופרסל פארם", "icon": "pill",          "color": "#7C3AED", "cards": [50, 100]},
    {"id": "victory",   "name": "ויקטורי",       "subtitle": null,          "icon": "trophy",        "color": "#0284C7", "cards": [15, 30, 40, 50, 90, 100, 200]},
    {"id": "nitzat",    "name": "ניצת הדובדבן",  "subtitle": null,          "icon": "cherry",        "color": "#E11D48", "cards": [20, 30, 40, 50, 90, 100, 150]},
    {"id": "yummy",     "name": "יאמי",          "subtitle": null,          "icon": "cookie",        "color": "#C026D3", "cards": [40, 100, 150, 200, 300, 400]},
    {"id": "shefa",     "name": "שפע ברכת השם",  "subtitle": null,          "icon": "wheat",         "color": "#15803D", "cards": [20, 30, 40, 50, 90, 100, 200]},
    {"id": "shufersal", "name": "שופרסל",        "subtitle": null,          "icon": "shopping-cart", "color": "#1D4ED8", "cards": [15, 20, 30, 40, 50, 100, 200]},
    {"id": "king",      "name": "קינג סטור",     "subtitle": null,          "icon": "crown",         "color": "#B45309", "cards": [20, 30, 40, 50, 100, 200]}
  ]
}
```
| Field | Type | Notes |
|---|---|---|
| `id` | string | Stable latin key. Send it as `brand` to `/optimize`. |
| `name` | string | Display name. Used in "מה לקנות ב{name}". The client adds the hyphen for Latin names ("ב-BE"). |
| `subtitle` | string or `null` | Small second line on the tile. Only BE has one. |
| `icon` | string | A lucide icon name (generic, not a store mark). |
| `color` | string | Tile colour, `#RRGGBB`. |
| `cards` | int[] | Card values in ₪, ascending. `cards[0]` is the smallest card. |

Errors: `500` only if `brands.json` is broken. The server checks the file at startup and refuses to start if it is invalid, so in practice this doesn't happen.

## POST /optimize
Finds the best mix of cards: first the least waste, then the fewest cards. When several mixes tie on both, any one of them may be returned (PRODUCT.md section 8).

Request body (`Content-Type: application/json`):
```json
{"brand": "shufersal", "amount": 53.5}
```
| Field | Type | Rule |
|---|---|---|
| `brand` | string | Required. An `id` from `/brands`. |
| `amount` | number | Required. A JSON number, finite, `0 < amount ≤ 10000`, **at most 2 decimal places** (`14.99` yes, `14.999` no). The client turns a comma into a dot and sends a number, never a string. Trailing zeros don't count: the JSON number `53.500` is 53.5. |

Other fields are ignored.

### Success `200`, `status: "ok"`
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "brand": "shufersal",
    "amount": 53.5,
    "cards": [{"value": 50, "count": 1}],
    "used": 50,
    "wasted": 3.5,
    "numCards": 1,
    "minCard": 15
  }
}
```
| Field | Type | Notes |
|---|---|---|
| `status` | `"ok"` | |
| `brand` | string | Echo of the request id. |
| `amount` | number | Echo of the amount (whole values as integers). |
| `cards` | array | `[{"value": int, "count": int}]`, **sorted by value, largest first**. Only values that are used: every `count` ≥ 1, each `value` appears once and is one of the store's cards. Render in this order. |
| `used` | int | Σ value × count. Always ≤ `amount`. |
| `wasted` | number | `amount − used`, exact (at most 2 decimals). |
| `numCards` | int | Σ count. |
| `minCard` | int | The store's smallest card. |

### Success `200`, `status: "below_minimum"`
Returned when `amount` is less than the store's smallest card. It is a success, not an error, so the client can show the amber warning card.
```json
{
  "success": true,
  "data": {
    "status": "below_minimum",
    "brand": "yummy",
    "amount": 35,
    "cards": [],
    "used": 0,
    "wasted": 35,
    "numCards": 0,
    "minCard": 40
  }
}
```
`wasted` always equals `amount` here.

### How it is computed
- B = floor(amount). Only whole shekels can buy cards. The agorot are always part of `wasted`.
- If B < `minCard`, the result is `below_minimum` and the solver doesn't run.
- Otherwise an integer program (PuLP + CBC): variables `n_c ∈ ℤ≥0`, constraint `Σ c·n_c ≤ B`, objective maximize `Σ c·n_c − (1/M)·Σ n_c` with `M = ⌊B/minCard⌋ + 1`.
- Two exact presolves keep every request fast. Neither changes the answer, which is checked against a DP for every store and every whole amount 1..10,000:
  - Card values and B are divided by the gcd of the store's cards.
  - Each card except the largest gets an upper bound on its count: if k copies of a card can be swapped for fewer cards with the same total (2×100 → 200), no fewest-cards mix holds k copies. The number of cards a customer can buy is still unlimited; the bound only limits how the optimal mix can be written.
- CBC has a 5-second time limit. A result is used only if CBC proves it optimal. Otherwise (time limit, a solver error, or a missing CBC binary) an exact dynamic program with the same rule answers, so the solver never causes a hang or a 500. Both paths give the same `used` and `numCards`; on a tie, they may pick different mixes.

### Errors
Checked in this order. The first failing check is returned.

| # | Condition | HTTP | `error` |
|---|---|---|---|
| 1 | Body is not valid JSON, or is not a JSON object (e.g. `[]`, `53`, `null`) | 400 | `משהו השתבש בחישוב. נסו שוב.` |
| 2 | `brand` missing, `null`, not a string, `""` or only spaces | 400 | `יש לבחור חנות` |
| 3 | `amount` missing, `null`, `""` or only spaces | 400 | `יש להזין סכום` |
| 4 | `amount` is any other string (including `"53"`), a boolean (`true` is **not** 1), an array, an object, `NaN`, `Infinity`, `-Infinity` (or a literal too big for a float, e.g. `1e400`), **or has more than 2 decimal places** (`14.999`, `53.001`, `-0.001`) | 400 | `יש להזין מספר, למשל 53 או 53.5` |
| 5 | `amount` ≤ 0 (`0`, `-0`, `-5`, `-0.01`) | 400 | `הסכום חייב להיות גדול מ-0` |
| 6 | `amount` > 10000 (`10000.01`, `50000`). Exactly `10000` is valid. | 400 | `הסכום המקסימלי הוא ₪10,000` |
| 7 | `brand` is not a known id (e.g. `"rami-levy"`) | 404 | `החנות לא נמצאה. נסו לרענן את הדף.` |
| 8 | Unexpected server failure (a bug; the solver itself falls back to the DP instead of failing) | 500 | `משהו השתבש בחישוב. נסו שוב.` |

Other HTTP errors also use the JSON envelope with `משהו השתבש בחישוב. נסו שוב.`: an unknown path (404), a wrong method (405) and a body over 16 KB (413).

## Examples
```
POST /optimize {"brand":"shufersal","amount":53}
200 {"success":true,"data":{"status":"ok","brand":"shufersal","amount":53,"cards":[{"value":50,"count":1}],"used":50,"wasted":3,"numCards":1,"minCard":15}}

POST /optimize {"brand":"shufersal","amount":53.3}
200 {... "amount":53.3, "cards":[{"value":50,"count":1}], "used":50, "wasted":3.3, "numCards":1 ...}

POST /optimize {"brand":"shufersal","amount":35}
200 {... "cards":[{"value":20,"count":1},{"value":15,"count":1}], "used":35, "wasted":0, "numCards":2 ...}

POST /optimize {"brand":"shufersal","amount":60}
200 {... "used":60, "wasted":0, "numCards":2, "cards":[{"value":40,"count":1},{"value":20,"count":1}] or [{"value":30,"count":2}] ...}   (tie: either is correct)

POST /optimize {"brand":"king","amount":10000}
200 {... "cards":[{"value":200,"count":50}], "used":10000, "wasted":0, "numCards":50 ...}

POST /optimize {"brand":"yummy","amount":35}
200 {"success":true,"data":{"status":"below_minimum","brand":"yummy","amount":35,"cards":[],"used":0,"wasted":35,"numCards":0,"minCard":40}}

POST /optimize {"brand":"shufersal","amount":true}
400 {"success":false,"error":"יש להזין מספר, למשל 53 או 53.5"}

POST /optimize {"brand":"shufersal","amount":14.999}
400 {"success":false,"error":"יש להזין מספר, למשל 53 או 53.5"}

POST /optimize {"brand":"shufersal","amount":10000.01}
400 {"success":false,"error":"הסכום המקסימלי הוא ₪10,000"}

POST /optimize {"brand":"rami-levy","amount":53}
404 {"success":false,"error":"החנות לא נמצאה. נסו לרענן את הדף."}
```

curl (Git Bash):
```
curl -s http://localhost:5001/health
curl -s http://localhost:5001/brands
curl -s -X POST http://localhost:5001/optimize -H "Content-Type: application/json" -d '{"brand":"shufersal","amount":53.5}'
```

## Changelog
- 2026-12-22: first version (almog).
- 2026-12-22 v2, from ella's review and dana's decisions:
  - more than 2 decimals is now error #4 (PRODUCT.md #42a), and the `amount` echo is exact instead of "rounded";
  - `/health` uses the standard envelope (`data.status`);
  - CORS on errors and the preflight, and Content-Type handling, are documented.
- 2026-12-22 v3, from alice's technical decisions (DECISIONS.md):
  - `cards` is now the ordered array `[{value, count}]` (largest first, `[]` below minimum). The v2 `{"50":1}` map and the `breakdown` field are removed.
  - CBC has a 5 s time limit, with an exact DP fallback.
  - CORS `Access-Control-Allow-Methods` is limited to GET, POST, OPTIONS (alex's nit).
