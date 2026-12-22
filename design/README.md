# M1 design preview

Static mockups for CEO approval. Nothing here is app code.

## Files
| File | What |
|---|---|
| `variant-a.html` | Variant A: light and clean |
| `variant-b.html` | Variant B: bold coral hero with a gradient |
| `variant-c.html` | Variant C (reference only): round-1 look (A's layout with B's colours, works offline, reset button, no footer), with a floating preview button, no chips and a larger title. Screenshots: `c-mobile-normal.png`, `c-desktop-normal.png` |
| `variant-c2.html` | **Variant C2: the approved design.** The round-2 redesign: gradient title "שארית חכמה", stretched result column, bigger cards. M3 is built from this page |
| `serve.py` | Preview server that sends `Cache-Control: no-store`, so browsers never mix old and new files |
| `vendor/` | Local copies for C: `tailwind-browser.js` (@tailwindcss/browser 4.3.5), `lucide.min.js` (0.469.0), `fonts/heebo.css` + 5 Heebo woff2 subsets (OFL) |
| `mock.js` | Shared mock logic: store data, a small exact solver (max used, then fewest cards, same rule as the backend), validation, state presets |
| `screenshots/{a,b}-{mobile,desktop}-{state}.png` | 390×844 phone and 1280×860 desktop, full page |

States (copy from `docs/PRODUCT.md` section 7):
- `empty`: no store selected
- `normal`: שופרסל ₪53, wasted ₪3
- `zero`: שופרסל ₪35 → 20 + 15, בלי בזבוז
- `multi`: ויקטורי ₪245 → 200 + 30 + 15
- `stack`: שופרסל ₪415, shows the ×2 badge
- `below`: יאמי ₪35
- `error`: no store and −20, so both inline errors show
- `loading`: "מחשב..." plus the "waking up" line
- `server`: network or server failure

The empty-state hint ("כאן יופיעו הכרטיסים לקנייה" / "בוחרים חנות, מזינים סכום ולוחצים על חשב") is not in PRODUCT.md yet. It is proposed copy.

## How to view
Playwright and some browsers block `file://`, so serve the folder. Use the no-cache server:
```
cd design
python serve.py 8765
```
`python -m http.server` also works, but it lets the browser cache files heuristically. All pages also load their local files through a small loader that adds `?v=<load time>`, so even with that server a normal reload always fetches fresh copies.
Then open `http://127.0.0.1:8765/variant-a.html` (or `variant-b.html`). A bar at the bottom switches states (or use `#normal`, `#below`, and so on in the URL). The page is live, so you can pick any store, type any amount and press חשב. Add `?clean` to hide the preview bar, which is how the screenshots were taken. Add `?fail` to make every חשב press end in the server-error state, which is how to try the real click flow for it. After any result, below-minimum card or server error, the result scrolls into view on phones (PRODUCT.md M3 #21a).

The mockups load Tailwind v4 (browser build), Heebo and lucide from CDNs, so they need internet.

## Palette
Sampled on 2026-12-21 from Cibus's public website, **https://cibus.pluxee.co.il/** (www.pluxee.co.il redirects there), by reading the computed CSS colours of every element on the home page with Playwright. Colours only: no Cibus logo, no Cibus fonts, and no wording that suggests an official product. The footer says it's an independent tool.

| Token | Hex | Where it is on cibus.pluxee.co.il | Our use |
|---|---|---|---|
| navy | `#231B49` | most-used text colour (256 elements), dark "להצטרף לסיבוס" button, SVG fills | text, primary button (A), result panel (B) |
| navy-2 | `#2A295C` | secondary text colour | button hover |
| coral | `#FF6770` | hero/header background | ₪ sign, accents, selected check, hero (B), wasted > 0 |
| coral-dark | `#B92D3A` | accent text colour | error text, wasted > 0 text (AA contrast on light backgrounds) |
| red | `#EA444E` | background + border of small controls | invalid input border, start of B's gradient |
| mint | `#6BE770` | green sticker/badge backgrounds | wasted = ₪0 tile, ×count badges (B) |
| purple | `#5600CA` | accent text, borders, an icon fill | end of B's gradient |
| lavender | `#EFEDF7` | light section background (gradient) | selected tile (A), page background (B) |
| mist | `#F6F5F7` | light background | page background (A) |
| line | `#E0DEE5` | light borders/backgrounds | borders |

Not from Cibus (chosen for the states):
- amber `#FFC94D` / `#FFF7E6` / `#F5B83D` / `#78350F` for the below-minimum warning
- muted text `#5B5770`

Store tile colours are neutral picks (not the stores' brand colours), each with a lucide icon instead of a logo: BE `pill`, ויקטורי `trophy`, ניצת הדובדבן `cherry`, יאמי `cookie`, שפע ברכת השם `wheat`, שופרסל `shopping-cart`, קינג סטור `crown`.

Contrast: white text is never put on coral (only about 2.8:1). Coral surfaces carry navy text, as Cibus's own site does.

## Variants
| | A: light and clean | B: bold gradient |
|---|---|---|
| Page | light grey, small header, white cards with borders, numbered steps 1 and 2 | coral hero (like Cibus's home page) with a big title and a green gift sticker. The form card overlaps the hero |
| Store tiles | white, navy border + coral check when selected, rounded-square icons | lavender, the selected tile turns solid navy, round icons |
| Amount | boxed field, red box when invalid | big underlined number, red underline when invalid |
| Button | solid navy "חשב" with a calculator icon | red→magenta→purple gradient "חשב ←" |
| Gift cards | in the store's own tile colour | the same brand gradient for every store, with a small store badge |
| Result | white card. Wasted tile: green outline when ₪0, coral outline when > 0 | navy panel. Wasted tile: solid mint when ₪0, solid coral when > 0 |
| Errors | plain red text with an icon | red text on a pale red pill |
| Below minimum | pale amber card with an amber border, amber warning-triangle icon | solid amber card, navy tile with a warning-triangle icon, larger text |

Shared by both: RTL, Heebo, mobile-first with 2 columns from 1024px (form on the right, result on the left), radio-group store picker (arrow keys work), visible focus rings, `aria-live` result and `role="alert"` errors, and a loading state for the backend's cold start.

## Variant C2 (`variant-c2.html`): the CEO-approved design, screenshots `c2-*.png`
- **Layout and colours:** A's layout (light page, white cards, numbered steps, boxed amount field) with B's colours. The red→purple gradient goes on the main button, the title, the gift cards and the selected-tile check. The wasted tile is solid mint at ₪0 and solid coral above ₪0, and the below-minimum card is solid amber. No hero, no footer, no quick-amount chips.
- **Headline (CEO's pick, #5):** "שארית חכמה" (also the tab title) with the subtitle "יתרת הסיבוס הופכת לכרטיסי מתנה, עם הכי פחות בזבוז". The title is gradient text in Heebo 900, 40px on a phone and 60px on desktop, always on one line.
- **Offline:** no CDN. Tailwind, lucide and Heebo load from `vendor/`. Checked in Playwright with every request outside localhost blocked: 0 outside requests, and Heebo still loads.
- **Pointer cursor:** on everything clickable (tiles, חשב, איפוס, נסו שוב, the preview controls), set in `@layer base` because Tailwind v4 resets buttons to the default cursor. The disabled חשב shows `wait`.
- **Reset "איפוס":** next to חשב and always enabled. It clears the store, the amount, the result, all errors and the waking line, and does nothing on the empty page. During loading it cancels the pending answer.
- **Desktop balance:** the result column is wider (5:6) and stretches to the form column's height in every state (tops aligned, bottoms 0 px apart). Gift-card size depends on how many card values there are:
  - 1 value: a 60%-wide card with a 60 px value
  - 2 values: half-width cards with a 48 px value
  - 3–4 values: a 2-column grid capped at 23rem with a 30 px value; on a phone, 3 per row
- **Preview controls:** a small floating button (top-left on desktop, bottom-left on a phone) that opens a panel of states. It is `position: fixed`, so it adds no page height. `?clean` hides it, `?fail` simulates a server error.

### No-scroll measurements
Taken in all 11 states, with and without `?clean`, network blocked. Page height never exceeds the viewport; there is no horizontal scroll anywhere.

| Viewport | Max page height | "חשב" bottom (worst: both errors) | Result bottom (worst) | Columns (desktop) |
|---|---|---|---|---|
| 390×844 | 844 | 529 | 766 (ויקטורי 345) | n/a |
| 1280×800 | 800 | 624 | 624 | tops 0 px, bottoms 0 px apart |
| 1366×657 | 657 | 624 | 624 | 0 / 0 |
| 1536×730 | 730 | 624 | 624 | 0 / 0 |
| 1920×945 | 945 | 624 | 624 | 0 / 0 |
| 375×667 (extra) | 785 | 529, above the fold | scrolls into view after חשב (ויקטורי 345: bottom 656 of 668) | n/a |

Screenshots (`?clean`, network blocked):
- `screenshots/c-mobile-{state}.png` (390×844) and `c-desktop-{state}.png` (1366×657) for every state
- `c-desktop1536-normal.png` and `c-desktop1920-normal.png`

States: empty, normal, zero, multi, stack, many (ויקטורי 345), below, error, loading, server, storesfail.

Mock-only note: the Tailwind browser build styles new classes a moment after a DOM change, so `revealResult()` measures after two animation frames. M3 ships prebuilt CSS.
