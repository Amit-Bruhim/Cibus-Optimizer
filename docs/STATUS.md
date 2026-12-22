# Status

**Current milestone: M4, Deploy. IN PROGRESS** (the CEO approved it, and the public repo plus the push, on 2026-12-22). Prep done: ella GO, M3 rerun 178/178 after #3a, backend 384 pass. Next: the CEO's Render + Netlify clicks.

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
  - Not yet tested: a real phone, iOS Safari, Firefox (the CEO checks on a phone in M4 #5).

## In progress
- M4: repo Amit-Bruhim/Cibus-Optimizer (public), first push by alice
- M4: the CEO creates the Render Blueprint, then imports to Netlify (site name `cibus-optimizer`)
- M4: ella, live tests (`npm run test:live`, then `test:coldstart`); dana accepts against #1–10

## Next
- Folder rename empty → cibus-optimizer: last, after Claude Code is closed (Windows locks a folder that running sessions use)

## Blocked
- none
