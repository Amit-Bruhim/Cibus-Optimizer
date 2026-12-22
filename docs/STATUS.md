# Status

**ALL MILESTONES DONE (2026-12-22).** M4 accepted by dana (#1–10): live at https://cibus-optimizer.netlify.app (API https://cibus-optimizer-api.onrender.com), repo https://github.com/Amit-Bruhim/Cibus-Optimizer (public).

## Milestones
| # | Milestone | Owner(s) | CEO gate |
|---|---|---|---|
| M1 | Design preview | alex, dana | ✅ The CEO approved **variant C2** with headline "שארית חכמה" (2026-12-22) |
| M2 | Backend: solver + `/health` `/brands` `/optimize`, `brands.json` with real data, pytest suite | almog (code), ella (tests/QA), alex (reviews API.md) | The CEO can run `pytest` and call the API |
| M3 | Frontend built from `design/variant-c2.html` and wired to the API, plus a Playwright E2E | alex, ella | The CEO runs it locally |
| M4 | Deploy: rename the folder, GitHub repo, Render + Netlify | almog, alex | The CEO approves the push, and does the account clicks |

## Done
- Plan approved by the CEO (2026-12-21)
- PRODUCT.md, ARCHITECTURE.md, DECISIONS.md
- M1: design/variant-c2.html is the approved look. A, B and C are kept for reference only.
  - Preview with `python design/serve.py 8765` (no-cache server).

- M2: backend/ (Flask, PuLP 3.3.2 ILP with gcd and dominance presolves, CBC time limit plus DP fallback), API.md v3.
  - Tests: 357 pytest pass; 70,000-case exhaustive check with 0 non-optimal answers.
  - Not yet tested: gunicorn and Render (M4).

- M3: frontend/ (Vite 6, React 19, Tailwind v4, local Heebo), pixel-identical to C2; e2e/ Playwright suite (165 tests).
  - Not yet tested: Firefox. The CEO's own phone passed in M4.

- M4: Render (backend) and Netlify (frontend) live, CORS limited to the site, Netlify badge off. Live E2E 32/32, real cold start passed (result at 22.5 s), the CEO's phone check passed. README in the CEO's house style.

## In progress
- none

## Next
- Follow-up (not blocking): on the next push that touches frontend/ or backend/, ella confirms each service redeploys by itself (#8 in practice; Netlify posts no commit status).
- CEO: after closing Claude Code, rename the folder `empty` → `cibus-optimizer` (optional; nothing depends on it).

## Blocked
- none
