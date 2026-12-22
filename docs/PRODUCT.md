# Product: Cibus Card Optimizer

Owner: dana (product). Last updated: 2026-12-22.
Related: `docs/ARCHITECTURE.md` (how), `docs/DECISIONS.md` (why), `docs/STATUS.md` (progress).

## 1. Problem
The CEO gets a monthly Cibus food budget. Whatever is left at the end of the month disappears. Moving leftovers to Wolt (any amount) is going away. The remaining option is store gift cards, but each store sells them only in fixed values, and the values differ per store. Working out by hand which mix of cards uses the most of the balance is slow and easy to get wrong.

**The app answers one question:** "At store X, with ₪B left, which cards do I buy?"
1. **Goal 1: waste the least money.**
2. **Goal 2: among the answers that waste the least, use the fewest cards.**
3. The answer always shows how much money is wasted.

## 2. Users
- **One user: the CEO**, on their phone, near the end of the month, with the Cibus app open in another tab to read the balance.
- Assumption (not verified): the phone keyboard shows a dot (`.`) as the decimal separator for Hebrew locale.
- Assumption: the CEO buys cards at face value (₪50 card costs ₪50 of balance), every listed value is always available, and there is no limit on how many of one card can be bought.

## 3. Scope

### In scope, in priority order
| P | Feature |
|---|---|
| P1 | Pick one store, enter the leftover amount, press "חשב", get the best mix of cards and the wasted amount |
| P1 | Input validation with inline Hebrew errors (empty, not a number, 0, negative, no store picked) |
| P1 | Distinct "below minimum" state when the amount is less than the store's smallest card |
| P1 | One-screen layout: on a phone the main button is reachable without scrolling; on a desktop the whole page, including the result, fits without scrolling (section 6.4) |
| P2 | Hebrew, RTL, mobile-first, Cibus-inspired colours (colours only, no Cibus logo, nothing that looks official) |
| P2 | Reset button "איפוס" that clears the store, the amount, the result and all errors (section 6.5) |
| P2 | Self-contained assets: fonts, CSS and icons ship with the site, with no CDN or other third-party request (section 6.6) |
| P2 | Cold-start handling: wake the backend on page load, and show a "waking up" message if a calculation takes long |

### Out of scope
- Accounts, login, saving history, remembering the last store
- Links to stores or buying cards inside the app
- A maximum quantity per card value (unlimited is assumed)
- Splitting one balance across several stores in one calculation
- Store logos and the Cibus logo. Store tiles are name + colour + a generic library icon (not a store mark). Confirmed by the CEO on 2026-12-22.
- A disclaimer footer (the CEO declined it on 2026-12-22)
- Discounts, fees, bonuses, or stock availability of cards
- Editing stores from the UI (stores change by editing `backend/brands.json`)
- English or any other language, analytics
- Quick amount chips (removed by the CEO on 2026-12-22)
- Calculating with no connection at all (PWA/offline mode). The page's own assets are local (section 6.6), but a calculation still needs the backend API.

## 4. Store data (from the CEO)
Card values in ₪. Display order on the page is the order below.

| # | Store (Hebrew name as shown) | Card values | Smallest card |
|---|---|---|---|
| 1 | BE (שופרסל פארם) | 50, 100 | 50 |
| 2 | ויקטורי | 15, 30, 40, 50, 90, 100, 200 | 15 |
| 3 | ניצת הדובדבן | 20, 30, 40, 50, 90, 100, 150 | 20 |
| 4 | יאמי | 40, 100, 150, 200, 300, 400 | 40 |
| 5 | שפע ברכת השם | 20, 30, 40, 50, 90, 100, 200 | 20 |
| 6 | שופרסל | 15, 20, 30, 40, 50, 100, 200 | 15 |
| 7 | קינג סטור | 20, 30, 40, 50, 100, 200 | 20 |

Store ids (latin keys) are almog's choice and go in `docs/API.md`. In the API and on the tile, BE is shown as the name "BE" with the subtitle "שופרסל פארם". Sentences use the name only ("ב-BE").

## 5. User flow
1. The CEO opens the page. The store list loads; while it loads, grey placeholder tiles hold the store area. If the list hasn't arrived after 3 seconds, the usual waking line "השרת מתעורר, זה עשוי לקחת עד דקה..." appears under the button row until the stores (or the load error) appear. No store is preselected.
2. The CEO taps a store tile. It is highlighted. Only one store can be selected.
3. The CEO types the leftover amount.
4. The CEO taps "חשב" (or presses Enter in the amount field).
5. Input is checked in the browser. If it is invalid, an inline error shows and no request is sent.
6. While waiting, the button shows "מחשב..." and is disabled. After 3 seconds a "waking up" line appears under it.
7. One of the result states shows (section 6).
8. When the CEO changes the store or edits the amount, the previous result and any error disappear.
9. At any point the CEO can tap "איפוס" to return to the empty page (section 6.5).

## 6. Result states

### 6.1 Normal (`status: "ok"`)
- Heading: "מה לקנות ב{store}".
- One gift-card visual per card value used, sorted from the largest value to the smallest, each with a "×{count}" badge.
- Summary row: used, wasted, number of cards.
- The wasted figure has its own highlighted tile. When wasted is ₪0 the tile is green and shows "בלי בזבוז".

Every result state (normal, below minimum, server error) appears with a short fade of about 180 ms (the approved plan's "result animations").

### 6.2 Below minimum (`status: "below_minimum"`)
- A separate warning card: amber/orange, a warning icon different from the normal state, and **no gift-card visuals**.
- It names the store's smallest card and the amount entered, and shows wasted = the whole amount.

### 6.3 Error
- Input errors: red text directly under the amount field (or under the store list for "no store"), and the field gets a red border. No result card is shown.
- Server or network failure: a red message in the result area. The button becomes active again so the CEO can retry.

### 6.4 Page layout (CEO, 2026-12-22)
- **Test viewports (CEO round 2, 2026-12-22):** real browser visible areas.

  | Device | Viewports |
  |---|---|
  | Desktop | 1366×657, 1536×730, 1920×945 |
  | Phone | 390×844 |

- **No scroll:** at every test viewport, the whole page (header, stores, amount, buttons and the result) fits with no vertical scroll in every state.
- **Stress cases:** the largest result is one with 4 different card values:
  - ויקטורי 345: {200, 100, 30, 15} or {200, 90, 40, 15}
  - שופרסל 285: {200, 50, 20, 15} or {200, 40, 30, 15}

  The tallest form is the both-errors state.
- **Phone result:** the result area starts directly under the button row (only the "waking up" line may sit between them).
- **Smaller phones** (for example 375×667, or a 390×844 phone with browser toolbars): the "חשב" row must still be above the fold. A result that doesn't fit is scrolled into view (M3 #21a).
- **Balanced desktop columns:** in every state, the result column and the form column have aligned tops, and their bottoms are within 8 px of each other. The gift cards are bigger than in round 1, sized to fill the result column rather than leave empty space under it.
- **Headline:** the title fits on one line and is the largest text in the header: at least 30 px on a 390 px phone and at least 40 px on desktop.
- **Pointer cursor:** every clickable element shows `cursor: pointer`. That means store tiles, "חשב", "איפוס" and "נסו שוב". "חשב" while disabled shows a non-pointer cursor (wait, default or not-allowed). The amount field keeps the text cursor.

### 6.5 Reset ("איפוס")
- A secondary button in the same row as "חשב", visually less prominent than "חשב".
- Tapping it clears the selected store, the amount field, the result, all inline errors, the server error and the "waking up" line. The page then looks exactly like the empty page on first load.
- It sends no request and does not reload the store list. There is no confirmation dialog.
- If the store list is still loading, reset does not touch that load: the placeholder tiles stay, and the waking line from M3 #3a stays (or still appears at 3 s) until the stores or the load error appear. Reset clears only the waking line that belongs to a calculation.
- It is always enabled. On the empty page it does nothing and shows no error.
- If tapped while a calculation is running, the page resets, "חשב" becomes active again, and the pending answer is ignored when it arrives (no result appears).

### 6.6 Self-contained assets (CEO, 2026-12-22)
- The Heebo font, all CSS and all icons are files in the project and are served from the site's own origin.
- The page makes no request to Google Fonts, any CDN, or any other third-party host. The only network requests are to the site's own origin and to the backend API.
- Confirmed by the CEO (2026-12-22): "works without internet" means the page's own files are local and no CDN is used. Calculations still go to the Render backend, and the architecture is unchanged.

## 7. Hebrew UI copy
Address the user in neutral forms ("יש ל...", plural "נסו"), never masculine or feminine singular, except the button "חשב" which the CEO chose.

| Key | Hebrew text |
|---|---|
| Page title and browser tab `<title>` | שארית חכמה |
| Subtitle | יתרת הסיבוס הופכת לכרטיסי מתנה, עם הכי פחות בזבוז |
| Store section label | באיזו חנות? |
| Amount label | כמה נשאר בסיבוס? |
| Amount placeholder | לדוגמה 53.5 |
| Button | חשב |
| Button while loading | מחשב... |
| Reset button | איפוס |
| Slow backend (after 3 s) | השרת מתעורר, זה עשוי לקחת עד דקה... |
| Empty result area: heading | כאן יופיעו הכרטיסים לקנייה |
| Empty result area: hint | בוחרים חנות, מזינים סכום ולוחצים על חשב |
| Normal: heading | מה לקנות ב{store} (Latin names take a hyphen: "ב-BE") |
| Gift-card visual: label | כרטיס מתנה (plus the store name) |
| Normal: count badge | ×{count} |
| Normal: used label | נוצל |
| Normal: wasted label | בוזבז |
| Normal: card count | 1 → "כרטיס אחד"; n > 1 → "{n} כרטיסים" |
| Normal: wasted is ₪0 | בלי בזבוז |
| Below minimum: heading | הסכום קטן מהכרטיס הקטן ביותר |
| Below minimum: body | הכרטיס הקטן ביותר ב{store} הוא ₪{minCard}, ונשארו לך ₪{amount}. |
| Below minimum: wasted | בוזבז ₪{amount} |
| Error: no store | יש לבחור חנות |
| Error: empty amount | יש להזין סכום |
| Error: not a number | יש להזין מספר, למשל 53 או 53.5 |
| Error: 0 or negative | הסכום חייב להיות גדול מ-0 |
| Error: too large (> ₪10,000) | הסכום המקסימלי הוא ₪10,000 |
| Error: unknown store (404) | החנות לא נמצאה. נסו לרענן את הדף. |
| Error: server/network | משהו השתבש בחישוב. נסו שוב. |
| Error: store list failed to load | לא הצלחנו לטעון את רשימת החנויות |
| Retry button (store list) | נסו שוב |

There is no footer.

**Number format:** `₪` before the number. Whole amounts have no decimals and use a thousands separator (`₪1,000`). Amounts with agorot show exactly 2 decimals (`₪3.50`). Digits must render left-to-right inside the RTL text (no reversed or jumping `₪`).

**Amount parsing (frontend):** trim spaces, then accept digits with at most one decimal separator, either a dot or a comma, and **at most 2 digits after it** (agorot). So `14.99` and `53.50` are valid, and `14.999` and `53.500` show the "not a number" error. A comma is turned into a dot before checking and sending, so `53,5` = `53.5`. The API always receives a JSON number.
- **Not a number:** `abc`, `5a`, `₪53`, `1e3`, `5..3`, `5,,3` and `1,000.5` (more than one separator in total) show the "not a number" error.
- **`1,000` and `53,500` show the "not a number" error**, because a comma plus 3 digits breaks the 2-decimal rule. This replaces the earlier "1,000 = 1.0" trade-off: the CEO now sees the mistake right away, and no request is sent.
- **Negative:** a leading minus followed by a valid number (`-5`) shows the "0 or negative" error.
- **Too large:** an amount above 10,000 shows the "too large" error. Exactly 10,000 is allowed.

## 8. Acceptance criteria
"Tie" rule for all milestones: when several mixes use the same amount of money and the same number of cards, **any of them is correct**. Tests must accept every listed option and must not require a specific one.

### M1: Design (static mockups in `design/`)
1. Mockups exist in `design/` and open in a browser without a build step, plus a screenshot of each at 390 px wide.
2. Every screen has `dir="rtl"`, `lang="he"`, Hebrew text from section 7, and the Heebo font.
3. The store picker shows all 7 stores from section 4, in that order, with their Hebrew names. Each is a tile with a colour, the name and an optional generic icon. No logos or store brand colours.
4. Round 1 (done): variants A and B for the CEO to choose from. Round 2: the CEO chose a new **variant C** (`design/variant-c.html`) with A's simple layout and B's colours. Criteria 1–3, 5–8 and 10–18 apply to variant C. Round 3 (CEO round-2 feedback): new headline, no chips, real browser viewports, balanced desktop columns. That round-3 page is now `design/variant-c2.html`, and `design/variant-c.html` holds the round-1 look. **Final design: C2 with headline "שארית חכמה", approved by the CEO on 2026-12-22. M1 is closed.** M3 builds from `design/variant-c2.html`. All of criteria 1–3, 5–8 and 10–18 apply to C2.
5. There is a mockup of each of these states: empty page; normal result with wasted > 0 (שופרסל 53: 1 × ₪50, נוצל ₪50, בוזבז ₪3, כרטיס אחד); normal result with wasted = ₪0 and more than one card value (שופרסל 35: ₪20 ×1 and ₪15 ×1, בלי בזבוז, 2 כרטיסים); below minimum (יאמי 35, smallest card ₪40); an inline input error; loading with the "waking up" line.
6. The wasted tile looks different from the used and count tiles, and is green in the ₪0 example.
7. The below-minimum card is amber/orange, uses a different icon from the normal state, and has no gift-card visuals. Someone glancing at it can tell it apart from a normal result without reading.
8. Input errors are red and sit directly under the field they refer to.
9. The colours are taken from Cibus's palette. There is no Cibus logo and no wording that claims to be Cibus or official. There is no footer.
10. At 375 px wide there is no horizontal scrolling, and the "חשב" and "איפוס" buttons and store tiles are at least 44 px tall.
11. Hebrew copy matches section 7 exactly.
12. **Reset:** "איפוס" sits in the same row as "חשב" and is visibly secondary. In the live mock, tapping it from the normal-result, below-minimum, both-errors, server-error and loading states returns the page to the empty state: no store selected, empty amount, empty-result placeholder, no errors. Tapping it on the empty page changes nothing.
13. **No scroll at the test viewports:** at 390×844, 1366×657, 1536×730 and 1920×945, `document.documentElement.scrollHeight` ≤ the viewport height in every state. That includes a 4-card-value result (ויקטורי 345 or שופרסל 285), יאמי 35 (below minimum), the both-errors state, loading and the server error. On the phone, the result area starts directly under the button row.
14. **Balanced desktop columns (applies: C2 is the candidate):** at each desktop viewport and in every state, the result column's top lines up with the form column's top, and their bottoms are within 8 px. Gift cards are larger than in round 1, and the result column has no large empty band under the cards.
15. **Pointer cursor:** hovering over each store tile, "חשב" and "איפוס" shows a pointer cursor. There are no amount chips.
16. **No internet needed for assets:** with the network disconnected, serving `design/` locally and opening variant C shows the page exactly as in the screenshots: Heebo font, icons and styling all present. The HTML and JS contain no `http(s)://` URL that the page loads (fonts, CSS, scripts, icons).
17. Screenshots of variant C at 390×844 and 1366×657 (the tightest desktop) for: empty, normal (שופרסל 53), zero waste (שופרסל 35), a 4-card-value result (ויקטורי 345 or שופרסל 285), below minimum (יאמי 35), both errors, loading and server error. Also one normal-result screenshot each at 1536×730 and 1920×945.
18. **Headline:** the title reads "שארית חכמה" and the subtitle "יתרת הסיבוס הופכת לכרטיסי מתנה, עם הכי פחות בזבוז". The browser tab shows "שארית חכמה". The title fits on one line on a 390 px phone and is the largest text in the header, at least 30 px on the phone and at least 40 px on desktop.

### M2: Backend (API and solver)
**Endpoints**
1. `GET /health` returns HTTP 200.
2. `GET /brands` returns all 7 stores with the exact names and card values from section 4, in that order. A store whose section 4 name has a part in brackets is split into `name` + `subtitle`: BE → `name` "BE", `subtitle` "שופרסל פארם", which matches the approved C2 tile. All other stores have `subtitle: null`.
3. Every `POST /optimize` success has `success: true` and `data.status` of `"ok"` or `"below_minimum"`, and always includes `wasted`.

**Invariants for every `ok` result** (ella can check these on any input)
4. `cards` is an array. Every item in `cards` has a `value` that is one of that store's card values and a whole `count` ≥ 1 (no zero entries). Values are unique, and items are sorted largest value first.
5. `used` = Σ value × count, and `used` ≤ amount.
6. `numCards` = Σ count.
7. `wasted` = amount − used, rounded to 2 decimals (so `53.3` gives `3.3`, never `3.2999…`).
8. **Optimality:** for every store and every whole amount from 1 to 1000, `used` equals the largest sum reachable with that store's cards (≤ amount), and `numCards` equals the fewest cards that reach that sum. Check against an independent brute-force or dynamic-programming reference in the tests.

**Example cases** (computed by hand; "or" means a tie, accept any listed option). The Cards column uses `{value:count}` shorthand: `{40:1, 20:1}` means `cards: [{"value":40,"count":1},{"value":20,"count":1}]`, and `{}` means `cards: []`.
| # | Store | Amount | Status | Cards | Used | Wasted | Cards count | What it checks |
|---|---|---|---|---|---|---|---|---|
| 9 | שופרסל | 53 | ok | {50:1} | 50 | 3 | 1 | basic case |
| 10 | שופרסל | 53.5 | ok | {50:1} | 50 | 3.5 | 1 | decimal amount |
| 11 | שופרסל | 53.3 | ok | {50:1} | 50 | 3.3 | 1 | no float noise |
| 12 | שופרסל | 60 | ok | {40:1, 20:1} **or** {30:2} | 60 | 0 | 2 | fewest cards; tie (not 20×3 or 15+15+30) |
| 13 | שופרסל | 35 | ok | {20:1, 15:1} | 35 | 0 | 2 | less waste beats fewer cards (not {30:1}, which wastes 5) |
| 14 | שופרסל | 15 | ok | {15:1} | 15 | 0 | 1 | amount equals the smallest card |
| 15 | שופרסל | 14 | below_minimum | {} | 0 | 14 | n/a | just below the smallest card; `minCard` = 15 |
| 16 | שופרסל | 0.5 | below_minimum | {} | 0 | 0.5 | n/a | positive but tiny; `minCard` = 15 |
| 17 | שופרסל | 250 | ok | {200:1, 50:1} | 250 | 0 | 2 | |
| 18 | שופרסל | 1000 | ok | {200:5} | 1000 | 0 | 5 | no limit per card value |
| 19 | BE (שופרסל פארם) | 149 | ok | {100:1} | 100 | 49 | 1 | large waste is still optimal |
| 20 | BE (שופרסל פארם) | 150 | ok | {100:1, 50:1} | 150 | 0 | 2 | not 50×3 |
| 21 | BE (שופרסל פארם) | 49 | below_minimum | {} | 0 | 49 | n/a | `minCard` = 50 |
| 22 | ויקטורי | 45 | ok | {30:1, 15:1} | 45 | 0 | 2 | not 15×3 |
| 23 | ויקטורי | 25 | ok | {15:1} | 15 | 10 | 1 | |
| 24 | ויקטורי | 95 | ok | {50:1, 30:1, 15:1} **or** {40:2, 15:1} | 95 | 0 | 3 | 3-card tie |
| 25 | ויקטורי | 290 | ok | {200:1, 90:1} | 290 | 0 | 2 | |
| 26 | ויקטורי | 14.99 | below_minimum | {} | 0 | 14.99 | n/a | `minCard` = 15 |
| 27 | ניצת הדובדבן | 170 | ok | {150:1, 20:1} | 170 | 0 | 2 | |
| 28 | ניצת הדובדבן | 25 | ok | {20:1} | 20 | 5 | 1 | |
| 29 | ניצת הדובדבן | 19 | below_minimum | {} | 0 | 19 | n/a | `minCard` = 20 |
| 30 | יאמי | 35 | below_minimum | {} | 0 | 35 | n/a | `minCard` = 40 |
| 31 | יאמי | 90 | ok | {40:2} | 80 | 10 | 2 | |
| 32 | יאמי | 130 | ok | {40:3} | 120 | 10 | 3 | less waste beats fewer cards (not {100:1}, which wastes 30) |
| 33 | יאמי | 250 | ok | {150:1, 100:1} | 250 | 0 | 2 | |
| 34 | יאמי | 450 | ok | {300:1, 150:1} | 450 | 0 | 2 | not 150×3 |
| 35 | שפע ברכת השם | 130 | ok | {100:1, 30:1} **or** {90:1, 40:1} | 130 | 0 | 2 | tie |
| 36 | שפע ברכת השם | 210 | ok | {100:1, 90:1, 20:1} **or** {90:2, 30:1} | 210 | 0 | 3 | less waste beats fewer cards (not {200:1}, which wastes 10); tie |
| 37 | קינג סטור | 70 | ok | {50:1, 20:1} **or** {40:1, 30:1} | 70 | 0 | 2 | tie |
| 38 | קינג סטור | 15 | below_minimum | {} | 0 | 15 | n/a | `minCard` = 20 |
| 39 | קינג סטור | 10000 | ok | {200:50} | 10000 | 0 | 50 | large amount |

40. Every `below_minimum` response has `cards: []`, `used: 0`, `wasted` = amount, and `minCard` = the store's smallest card.

**Validation** (`success: false`, Hebrew `error` text from section 7)
41. `amount` missing, `null` or `""` → HTTP 400, "יש להזין סכום".
42. `amount` is `"abc"`, `"53"` (a numeric string, not a JSON number), `true`, `[]`, `{}`, `NaN` or `Infinity` → HTTP 400, "יש להזין מספר, למשל 53 או 53.5". (`true` must not be read as 1.) A string that is empty or only spaces counts as missing (criterion 41).
42a. `amount` with more than 2 decimal places (`14.999`, `53.001`) → HTTP 400, "יש להזין מספר, למשל 53 או 53.5". `14.99` and `53.5` stay valid (rows 10 and 26).
43. `amount` is `0`, `-5` or `-0.01` → HTTP 400, "הסכום חייב להיות גדול מ-0".
44. `brand` missing, `null`, `""`, only spaces, or not a string (`5`, `[]`, `{}`, `true`) → HTTP 400, "יש לבחור חנות". Never 404 or 500. 404 is only for a non-empty string that matches no store.
45. `brand` is an unknown id (e.g. `"rami-levy"`) → HTTP 404, "החנות לא נמצאה. נסו לרענן את הדף."
46. A body that is not JSON, or JSON that is not an object → HTTP 400, "משהו השתבש בחישוב. נסו שוב.", and the server does not crash.
46a. When several fields are invalid, the API returns one error, checked in this order:
   1. malformed body
   2. `brand` missing or empty
   3. `amount` missing
   4. `amount` not a number (including more than 2 decimals)
   5. `amount` ≤ 0
   6. `amount` > 10,000
   7. unknown `brand` (404)

   Example: `{}` → "יש לבחור חנות". `{"brand":"rami-levy","amount":0}` → 400, "הסכום חייב להיות גדול מ-0". (The frontend shows both of its own errors at once; see M3 #11.)

**Performance and running**
47. Every example above responds in under 2 seconds on a local machine.
48. `pytest` in `backend/` passes, and covers rows 9–39, criteria 4–8, 40–46a and 49.
49. `amount` is `10000.01` or `50000` → HTTP 400, "הסכום המקסימלי הוא ₪10,000". `amount` = `10000` is still valid (row 39).

### M3: Frontend (wired to the API)
1. The page matches the design the CEO approved at M1.
2. On load the page calls `/health` once and loads stores from `/brands`. No store name or card value is hard-coded in `frontend/`.
3. If `/brands` fails, or has no answer within 90 seconds, the page shows "לא הצלחנו לטעון את רשימת החנויות" and a "נסו שוב" button. Tapping it loads the list again, and on success the stores appear.
3a. **Waking line during the store load:** if `/brands` has not answered after 3 seconds, the existing waking line "השרת מתעורר, זה עשוי לקחת עד דקה..." shows in its usual place under the "חשב" / "איפוס" row (the same element and style as M3 #14, `data-testid="waking-line"`). The placeholder tiles stay visible meanwhile. The line is hidden before 3 s and disappears as soon as the stores or the load error appear. No-scroll (M3 #28) still holds.
4. No store is selected on load. Tapping a store highlights it. Tapping another store moves the highlight. Only one is highlighted at a time.
5. On a phone, the amount field opens a numeric keyboard with a decimal point (`inputmode="decimal"`).
6. There are no quick amount chips on the page (removed by the CEO).
7. Pressing "חשב" with no store → "יש לבחור חנות" under the store list. No request is sent.
8. Pressing "חשב" with an empty amount (or only spaces) → "יש להזין סכום". No request is sent.
9. Pressing "חשב" with `abc`, `1e3`, `1,000`, `1,000.5` or `14.999` → "יש להזין מספר, למשל 53 או 53.5". No request is sent. `53.50` and `53,50` are valid.
10. Pressing "חשב" with `0` or `-5` → "הסכום חייב להיות גדול מ-0". No request is sent.
10a. Pressing "חשב" with `10000.01` → "הסכום המקסימלי הוא ₪10,000". No request is sent.
10b. שופרסל `53,5` gives exactly the same result as `53.5` (criterion 17), and the request body has `"amount": 53.5` (a number, not a string).
11. If the store and the amount are both invalid, both errors show at the same time.
12. Editing the amount clears the amount error. Picking a store clears the store error.
13. Pressing Enter in the amount field does the same as pressing "חשב".
14. While a request is running, the button reads "מחשב..." and is disabled, so a double tap sends only one request. If it runs longer than 3 seconds, "השרת מתעורר, זה עשוי לקחת עד דקה..." appears.
15. שופרסל 53 → normal state: one ₪50 card ×1; "נוצל ₪50", "בוזבז ₪3", "כרטיס אחד".
16. שופרסל 35 → normal state: ₪20 ×1 shown before ₪15 ×1 (largest first); the wasted tile is green with "בלי בזבוז"; "2 כרטיסים".
17. שופרסל 53.5 → "בוזבז ₪3.50".
18. יאמי 35 → below-minimum state: "הכרטיס הקטן ביותר ביאמי הוא ₪40, ונשארו לך ₪35." and "בוזבז ₪35", with no gift-card visuals.
19. קינג סטור 10000 → shows ₪200 ×50 and "נוצל ₪10,000".
20. If the API returns an error (400/404), its Hebrew `error` text is shown. If the request fails or times out (no response within 90 seconds), "משהו השתבש בחישוב. נסו שוב." is shown and the button is active again.
21. After a result is shown, changing the store or editing the amount removes the result.
21a. On a 390×844 screen, after a result, the below-minimum card or the server error appears, the page scrolls so the top of it is visible without the user scrolling.
22. At 375 px wide: no horizontal scroll, all text readable, and `₪` amounts render in the right order inside the RTL text.
23. No Cibus logo and no footer anywhere. The browser tab title is the page title from section 7.
24. A Playwright E2E test in `e2e/` runs criteria 15, 16, 18, 8 and 25 against the local backend and passes.
25. **Reset after a result:** after שופרסל 53 shows its result, tapping "איפוס" leaves no store selected, an empty amount field, the empty-result placeholder and no errors. No network request is sent.
26. **Reset after errors:** after both inline errors are showing, or after the server error, tapping "איפוס" removes them all.
27. **Reset while loading:** tapping "איפוס" while "מחשב..." is showing resets the page and makes "חשב" active again. When the pending response arrives, no result appears.
28. **No scroll:** at 390×844, 1366×657, 1536×730 and 1920×945, `document.documentElement.scrollHeight` ≤ the viewport height in every state. That includes a 4-card-value result (ויקטורי 345 or שופרסל 285), יאמי 35, both inline errors and the server error. At 375×667 the "חשב" row is still visible on load without scrolling.
29. **Balanced desktop columns:** at each desktop viewport, the result and form columns have aligned tops and bottoms within 8 px, in every state. The page matches the approved design's card size.
30. **Pointer cursor:** the computed `cursor` is `pointer` for every store tile, "חשב", "איפוס" and "נסו שוב". It is not `pointer` for "חשב" while it is disabled.
30a. **Headline:** the title, subtitle and browser tab text match section 7.
31. **Self-contained assets:** loading the page sends requests only to its own origin and the API URL, with none to Google Fonts, a CDN or any other host. The built `dist/` contains the Heebo font files.

### M4: Deploy
1. Nothing is pushed to GitHub and nothing is deployed until the CEO approves it.
2. The repo contains no secrets, `.env` files, `node_modules`, or virtual environments.
3. The Render URL `/health` returns HTTP 200.
4. The live Netlify URL loads over HTTPS and shows all 7 stores.
5. On the live URL, on a phone: שופרסל 53 gives 1 × ₪50, "בוזבז ₪3"; יאמי 35 gives the below-minimum state; an empty amount gives "יש להזין סכום".
6. Cold start: after the backend has been idle for over 15 minutes, opening the live URL and calculating שופרסל 53 succeeds within 60 seconds. During the wait, the "waking up" line is shown, either while the stores load (M3 #3a) or while calculating (M3 #14). At no point does the user wait more than 3 seconds with no message.
7. The API sends CORS headers that allow the Netlify origin only. A request with `Origin: https://example.com` gets no `Access-Control-Allow-Origin` for that origin.
8. A push to the main branch redeploys, with no manual steps, each service whose folder changed: `backend/` → Render, `frontend/` → Netlify. A push that changes neither folder (docs only) may skip both. Accepted at M4 on GitHub's deployment record: Render deployed push 365ec34 and skipped the docs-only push eb2651a. Follow-up: the next real push that changes `frontend/` or `backend/` must show the matching redeploy (ella checks it).
9. On the live Netlify URL, the browser's network log shows requests only to the Netlify origin and the Render API. The Heebo font is served from the Netlify origin.
10. With the Render backend awake, the hardest known amounts answer in under 5 seconds each: יאמי 9999 (68 s before almog's fix), plus קינג סטור 10000 and ויקטורי 345. All M2 timings were measured on one dev machine, and Render's free tier has a slower CPU.

## 9. CEO branding decisions
1. **Title:** "שארית חכמה" (option #5, picked by the CEO on 2026-12-22, after rejecting "מחשבון כרטיסי מתנה" and "כל שקל נחשב"). סיבוס appears only in the subtitle.
2. **Disclaimer footer:** declined. There is no footer.
3. **Store logos:** none. Tiles use colour + name + a generic icon. Kept.

Open for the CEO:
- None. C2 with "שארית חכמה" was approved on 2026-12-22.
