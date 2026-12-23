# Decisions

## Product (owner: dana)
- **2026-12-21: Ties between equal mixes.** Q: Several mixes can waste the same and use the same number of cards. Which one is shown? Decision: Any of them. The backend returns one, and tests accept all. Reason: the CEO doesn't care which ₪ split they buy, only about waste and card count.
- **2026-12-21: Below minimum still shows wasted.** Q: What does "wasted" show when no card fits? Decision: The whole amount (for example יאמי 35 → בוזבז ₪35). Reason: the CEO asked that every answer show the waste.
- **2026-12-21: Decimal input.** Q: Which formats are accepted? Decision: Digits with at most one decimal separator. *(Comma handling revised in the next entry.)* `1e3`, `₪` and any other character give the "not a number" error. Wasted shows 2 decimals when there are agorot.
- **2026-12-21: Comma accepted as a decimal separator** (revises the entry above, raised by alice). Q: Should `53,5` give an error? Decision: No. The client turns a comma into a dot before checking and sending. More than one separator in total is still an error. Reason: some Hebrew/European decimal keypads show a comma, and the CEO shouldn't get an error for typing a normal number. Trade-off: `1,000` is read as 1. This is acceptable because the below-minimum message shows "₪1", so the mistake is visible.
- **2026-12-21: Amount cap copy.** Q: What does the user see above alice's ₪10,000 cap? Decision: "הסכום המקסימלי הוא ₪10,000", checked in the client and the API. Exactly 10,000 is allowed.
- **2026-12-21: No store preselected.** Q: Should a store be selected by default? Decision: No. Pressing "חשב" without a store shows "יש לבחור חנות". Reason: a default store can silently give the answer for the wrong store.
- **2026-12-21: Stale results are cleared.** Q: What happens to a result when the input changes? Decision: Changing the store or editing the amount removes the result. Reason: a result next to different inputs is misleading.
- **2026-12-21: Card order in results.** Q: How are cards in the result ordered? Decision: Largest value first. Reason: it is predictable and easy to test.
- **2026-12-21: Cold-start message.** Q: How do we handle Render's 30–50 s wake-up? Decision: After 3 s of waiting, show "השרת מתעורר, זה עשוי לקחת עד דקה...". Reason: without it, the CEO would think the app is broken.
- **2026-12-21: Neutral Hebrew address.** Q: Gendered or neutral wording? Decision: Neutral forms ("יש ל...", "נסו"). The one exception is the button "חשב", which the CEO chose. Reason: it reads naturally for anyone.
- **2026-12-21: Quick chips kept at P3.** Q: Are the amount chips from the plan worth building? Decision: Keep ₪50/₪100/₪200 chips. They fill the field and don't auto-calculate, and they are the first thing cut if time is short. Reason: they are in the approved plan, but leftover balances are rarely round, so their value is low.
- **2026-12-21: No splitting across stores.** Q: Should one balance be split across several stores? Decision: Out of scope. Reason: the CEO's flow is one store per purchase, and splitting adds complexity for little value.
- **2026-12-21: Amount range.** Q: What is the largest amount the app must handle? Decision: Up to ₪10,000 must work in under 2 s. Above that is rejected (alice's technical cap, see the "Amount cap copy" entry). Reason: a monthly food budget is far below ₪10,000 (assumption).
- **2026-12-21: Pending CEO (branding).** Title without the Cibus name, a disclaimer footer, and no store logos. These are recommended and used as defaults in PRODUCT.md section 9, and they wait for the CEO's decision.
- **2026-12-22: Generic icons on store tiles.** Q (alex): Can store tiles carry a generic lucide icon (cart, cherry, crown…) next to the colour and name? Decision: Yes. Icons must be generic library icons, never a store's logo or brand mark, and tile colours must not copy store brand colours. Reason: the tiles are much easier to tell apart at a glance, it costs nothing, and generic icons raise no trademark issue.
- **2026-12-22: Empty-state copy.** Q (alex): What does the result area show before the first calculation? Decision: "כאן יופיעו הכרטיסים לקנייה" / "בוחרים חנות, מזינים סכום ולוחצים על חשב". The same placeholder shows when only an input error is present. Reason: it tells the user the next step, and the wording is neutral.
- **2026-12-22: Result details accepted as designed.** Q (alex): How are the card count, below-minimum waste and server error presented? Decision:
  - The card-count tile has no separate label ("כרטיס אחד" / "{n} כרטיסים" is enough).
  - Below-minimum waste is a small "בוזבז ₪{amount}" pill.
  - The server error is a red card in the result area.
  - Each gift-card visual carries the label "כרטיס מתנה" and the store name.
  - Reason: all of them meet PRODUCT.md, and none needs an extra string.
- **2026-12-22: Latin store names take a hyphen after ב.** Q: How is "ב{store}" written for BE? Decision: "ב-BE". Hebrew names attach directly ("בשופרסל"). Reason: standard Hebrew style for Latin words.
- **2026-12-22: CEO branding decisions** (resolves the "Pending CEO" entry). Q: Title, disclaimer footer and store logos? Decision: The title "מחשבון כרטיסי מתנה" stays. There is no disclaimer footer (the CEO declined it), and there are no store logos. Reason: CEO's call.
- **2026-12-22: Design direction is variant C** (CEO). Q: A or B? Decision: Neither. Variant C uses A's simple layout with B's colours. Reason: CEO's call after seeing both.
- **2026-12-22: Reset button "איפוס"** (CEO, new feature). Q: How exactly does reset behave? Decision:
  - It is a secondary button next to "חשב", always enabled, with no confirmation dialog.
  - It clears the store, the amount, the result, all errors and the "waking up" line, and sends no request.
  - If tapped during a calculation, the late answer is ignored.
  - Reason: the CEO wants a one-tap way back to a clean page. Ignoring a late answer prevents a result appearing on a page the user just cleared.
- **2026-12-22: One-screen layout** (CEO). Q: How much may the user scroll? Decision:
  - Phone, 390×844: everything up to and including the "חשב" row is visible without scrolling, even with both inline errors showing. The result starts right under the buttons and scrolls into view if needed.
  - Desktop, 1280×800: no vertical scroll in any state. The stress case is ויקטורי 345, which needs 4 card values.
  - Reason: the CEO wants the main action reachable without scrolling. The error state is included because that is exactly when the user needs the button again.
- **2026-12-22: Pointer cursor on everything clickable** (CEO). Store tiles, chips, "חשב", "איפוס" and "נסו שוב" all use a pointer. A disabled "חשב" does not.
- **2026-12-22: Self-contained assets** (CEO). Q: What does "works without internet" cover? Decision: The font, CSS and icons ship with the site, with no CDN or Google Fonts requests. A calculation still needs the backend API. **Confirmed by the CEO on 2026-12-22**, and the architecture is unchanged. Reason: the CEO's own wording, "no CDN fonts, CSS or icons", is about assets. Fully offline calculation would mean moving the solver into the browser, which changes the approved architecture.
- **2026-12-22: Variant C accepted by dana** against M1 #1-17. Small calls made in the review:
  - A disabled "חשב" may show the wait cursor (any non-pointer cursor is fine).
  - שופרסל 285 is an equal stress case to ויקטורי 345 (both need 4 card values).
  - The layout rules are measured on the browser viewport. On a real phone with toolbars, only the button row is guaranteed above the fold, and #21a handles the result.
  - Reason: each one meets the intent of the CEO's rule without extra work.
- **2026-12-22: New headline** (CEO round 2 asked for new, bigger text). Q: What replaces "מחשבון כרטיסי מתנה"? Decision: Title "כל שקל נחשב", subtitle "הופכים את יתרת הסיבוס לכרטיסי מתנה, עם מינימום בזבוז". The title is at least 32 px on the phone and 40 px on desktop. Reason:
  - It is short and idiomatic, and doubles as "every shekel is calculated".
  - It stays true even when some waste can't be avoided. "Zero waste" wording would contradict results like שופרסל 53 → בוזבז ₪3.
  - סיבוס appears only in the subtitle.
  - Two alternatives went to alice for the CEO.
- **2026-12-22: Quick amount chips removed** (CEO; revises the "Quick chips kept at P3" entry). Q: Keep the ₪50/₪100/₪200 chips? Decision: No. They are removed from the page, the copy and the criteria. Reason: CEO's call. Leftover balances are rarely round anyway.
- **2026-12-22: Real browser viewports and balanced columns** (CEO round 2). Q: Where must the page fit, and how should the desktop look? Decision:
  - No vertical scroll in any state at 390×844, 1366×657, 1536×730 and 1920×945 (replaces 1280×800).
  - On desktop, the result and form columns line up at the top and their bottoms are within 8 px, with bigger gift cards.
  - The 375×667 fallback still keeps "חשב" above the fold, and #21a scrolls the result into view.
  - Reason: CEO's call. These are the real viewports of the screens the CEO uses.
- **2026-12-22: Variant C round 3 accepted by dana** against M1 #1-18.
  - The headline is gradient text at 40/60 px.
  - The chips are gone from C. The shared mock.js still has the dead chip code for A and B; this is acceptable because it is mockup-only.
  - No scroll at all 4 test viewports, and the desktop columns are flush.
  - The 375×667 fallback is OK.
- **2026-12-22: Headline reopened** (CEO rejected "כל שקל נחשב"). Q: What should the title be? Decision: pending the CEO's choice. Six options went to alice; dana recommends #4, with #5 as second choice:
  1. מה לקנות ביתרה?
  2. היתרה עושה שופינג
  3. מקסימום מהיתרה
  4. לפני שהיתרה נעלמת
  5. שארית חכמה
  6. מיתרה לכרטיס מתנה

  Each title has a subtitle, and the subtitles carry סיבוס. Rules: one line at about 30 px on a phone, no "zero waste" promise. The CEO also prefers round 1's look of variant C. alex is restoring it, and keeping round 2 as variant-c2.html. Reviews are on hold until the CEO picks.
- **2026-12-22: Layout rules for the restored round-1 look** (CEO, via alice). Q: Do the round-2 layout rules still apply? Decision:
  - The no-scroll rule at 390×844, 1366×657, 1536×730 and 1920×945 stays (M1 #13, M3 #28).
  - Balanced desktop columns and bigger cards (M1 #14, M3 #29) are on hold until the CEO picks restored C or C2.
  - Reason: the CEO explicitly asked for no scroll. The column balance belongs to C2's look.
- **2026-12-22: Headline chosen** (CEO, resolves "Headline reopened"). Decision: Title "שארית חכמה", subtitle "יתרת הסיבוס הופכת לכרטיסי מתנה, עם הכי פחות בזבוז". Reason: CEO's pick (option #5). It is short and works like a name, with סיבוס only in the subtitle.
- **2026-12-22: Restored C is the candidate** (via alice; the CEO is confirming over C2). Balanced columns and bigger cards (M1 #14) are not required for restored C. The no-scroll rule at all 4 viewports still applies.
- **2026-12-22: C2 is the chosen direction** (CEO: "C2 is great"; this replaces the "Restored C is the candidate" entry). Decision: `design/variant-c2.html` with headline "שארית חכמה", pending the CEO's final approval. M1 #14 (balanced columns, bigger cards) applies again, as do M1 #13 (no scroll at the 4 viewports) and M3 #28-29. Reason: the CEO had seen C2 broken earlier because of a cache bug. Seen working, they prefer it.
- **2026-12-22: Variant C2 accepted by dana** against M1 #1-18, with the headline "שארית חכמה" (40/60 px gradient, one line). Details:
  - No chips and no outside URLs.
  - No scroll at all 4 viewports (alex's measurements).
  - The desktop columns are flush in every state, and the cards are bigger.
  - Restored C (`variant-c.html`) is no longer the candidate. Its 28 px phone title would fail M1 #18 (≥ 30 px), which doesn't matter unless the CEO switches back.
  - Note for the CEO: at 1920×945 the page sits in the upper part of the screen, with empty space below. That is within the criteria, not a defect.
- **2026-12-22: M1 closed. The CEO approved C2** with headline "שארית חכמה" as the final look. M3 builds from `design/variant-c2.html`. alice confirmed at 100% that the 1920×945 screenshot renders correctly (the earlier oddity was only downscaling).
- **2026-12-22: At most 2 decimal places** (almog, M2). Q: Should `14.999` be accepted? Decision: No. More than 2 decimals gives the "not a number" error in both the client and the API. Reason: Cibus balances are in agorot. Accepting extra decimals produces confusing results, for example שופרסל 14.999 → below minimum showing "₪15 left" when the smallest card is ₪15.
- **2026-12-22: API validation details** (almog, M2). Decision:
  - A malformed body or a non-object body reuses "משהו השתבש בחישוב. נסו שוב." Only developers can trigger it, so there is no new copy.
  - Numeric strings such as `"53"` → "not a number". The API takes JSON numbers only.
  - When several fields are invalid, one error is returned, in this order: body → brand missing → amount missing → not a number → ≤ 0 → > 10,000 → unknown brand (404).
  - Reason: almog's defaults are sound. The frontend shows all of its own errors anyway.
- **2026-12-22: Non-string brand** (ella, M2). Q: What happens with `brand` = `5`, `[]` or `null`? Decision: Treat it like a missing brand → 400 "יש לבחור חנות". 404 is only for a non-empty string that matches no store. Reason: a wrong-type brand is a malformed request, not an unknown store, and it must never cause a 500.
- **2026-12-22: BE name split.** Q: Does `name` "BE" + `subtitle` "שופרסל פארם" meet M2 #2 ("exact names")? Decision: Yes. #2 is reworded to describe the split. Reason: it matches the approved C2 tile, and sentences read better with the short name ("ב-BE").
- **2026-12-22: M2 accepted by dana**, alongside ella's PASS on #1-49 (docs/QA.md, "M2 results"). Evidence:
  - 357 pytest tests pass.
  - 35/35 real-HTTP checks pass.
  - 70,000 cases (every store × ₪1-10,000) gave 0 non-optimal answers, and there are 0 open bugs.
  - dana checked `backend/brands.json` against section 4: all 7 stores, names and card values match, in order.

  Follow-up: a new M4 #10 checks speed on Render for the hardest amounts. Reason: all timings so far come from one dev machine, and יאמי 9999 once took 68 s.
- **2026-12-22: "1,000" is an error** (alex, M3; replaces the "1,000 is read as 1" trade-off in the comma entry). Q: The 2-decimal rule and the old comma trade-off conflict. Which wins? Decision: the 2-decimal rule. `1,000` (a comma plus 3 digits) → "יש להזין מספר, למשל 53 או 53.5", and no request is sent. Reason: the error shows the mistake right away, where the old rule gave a misleading ₪1 below-minimum result.
- **2026-12-22: alex's two M3 additions accepted.**
  - **Store-tile skeleton while `/brands` loads.** It fills a gap in the spec: a cold start can take up to 50 s, and the store area needs some placeholder.
  - **180 ms fade-in on results.** It traces to the CEO-approved plan ("motion for result animations"), and it is short enough not to change the approved look.

  Both are flagged to the CEO for the local review, per the CEO's rule against unrequested design changes.
- **2026-12-22: M3 accepted by dana**, alongside ella's PASS on #1-31 (docs/QA.md, "M3 results"). Evidence:
  - 165/165 E2E pass on the dev server, on a fresh production build and in WebKit.
  - Each M3 criterion has its own test result.
  - 0 open bugs.

  Not tested yet: a real phone (numeric keyboard, iOS Safari), Firefox, and live URLs. The live URLs are M4, and the CEO's phone check falls under M4 #5.
- **2026-12-22: Live URLs keep "cibus"** (CEO). Q: Should the public URLs avoid "cibus", as the title does? Decision: No. Keep cibus-optimizer.netlify.app and cibus-optimizer-api.onrender.com, as planned. Reason: CEO's call. dana had recommended a neutral name (e.g. smart-leftover) for consistency with the brand-free title. No criterion depends on the name.
- **2026-12-22: Waking line also during the store-list load** (ella, M4 pre-check; extends "Cold-start message"). Q: On a Render cold start, `/brands` hangs too, so the CEO sees silent placeholder tiles for 30-50 s and never sees the waking line. What should happen? Decision:
  - After 3 s without `/brands`, show the existing waking line "השרת מתעורר, זה עשוי לקחת עד דקה..." in its usual place under the button row, using the same element (alex's suggestion; dana first said "in the store area"). Hide it when the stores or the load error appear. No new UI element, and the approved, measured layout stays valid.
  - `/brands` gets the same 90 s limit as `/optimize`, then shows the load error with "נסו שוב".
  - New M3 #3a; M3 #3 and M4 #6 reworded.

  Reason: the original decision exists because silence makes the CEO think the app is broken, and the morning's first visit hits exactly this. It uses existing approved copy, so it is not a new design change.
- **2026-12-22: Reset during a slow store load** (ella). Q: Does "איפוס" hide the waking line while `/brands` is still loading? Decision: No. The store-load waking line stays until the stores or the load error appear. Reset clears only a calculation's waking line. Reason: reset never cancels the store load, and hiding the line would bring back the silent wait that the cold-start decision exists to prevent.
- **2026-12-22: M3 re-accepted by dana after the #3a change**, alongside ella's retest PASS (docs/QA.md, "M3 rerun after #3a"). 178/178 pass on the dev server and on a fresh production build. Covered:
  - #3: the 90 s /brands limit.
  - #3a: one waking-line under the button row, from 3 s.
  - 6.5: reset in both orders.
  - #28-29: no scroll and balanced columns in the new state.

  M4 #6 can now pass.
- **2026-12-22: "Powered by Netlify" badge removed** (CEO). Q: Keep the badge that Netlify injects on free-plan sites? Decision: No. The CEO turned it off with the free dashboard switch, so there is no cost. alice confirmed that the live HTML no longer injects the badge script. Reason: it isn't part of the approved C2 design, and as a fixed overlay it can cover content on a phone. ella re-checks M4 #9 and M3 #28 on the live URL as part of the M4 runs.
- **2026-12-22: Netlify's HTML comment stays** (ella, M4). Q: Netlify injects an invisible HTML comment linking to netlify.new. Remove it? Decision: No. It makes no request, loads no script and is never shown, so M4 #9 holds and the user can't tell it's there. Reason: no user value in chasing it.
- **2026-12-22: M4 #8 means "the changed service redeploys"** (ella). Q: Must every push redeploy both services? Decision: No. A push redeploys, with no manual steps, each service whose folder changed. Docs-only pushes may skip both. For evidence, dashboard confirmation of auto-deploy on `main` is enough. Reason: skipping unchanged services is normal, and it avoids a needless cold restart. A dummy code push just to prove it would add churn for no user value.
- **2026-12-22: M4 accepted by dana** (#1-10). Evidence:
  - #1-2: ella's pre-push audit and the published tree.
  - #3-5, #7, #9-10: live smoke 20/20 and live suite 32/32 on Pixel 7 and iPhone 13. The CEO's real-phone check passed.
  - #6: a real cold start at 22:52. The backend took 13.4 s, the waking line showed, and the result came at 22.5 s.
  - #8: accepted on alice's evidence. GitHub shows a Render deployment triggered by push 365ec34, and none for the docs-only eb2651a, which is the intended folder-based skip. Dashboard confirmation is waived.

  **Open follow-up:** Netlify shows no commit statuses, so its push-triggered redeploy is not yet seen in practice. ella confirms it, and Render's, on the next push that touches `frontend/` or `backend/`. If either doesn't redeploy, it's logged as a bug. Reason: a fake code change or a CEO dashboard visit costs more than the small risk. If auto-deploy is missing, the next change simply won't go live, and that is quickly noticed and fixed.
- **2026-12-22: Result scrolls into view on phones.** Q: On a 390×844 screen the result starts near the bottom edge. Must it be visible? Decision: Yes. After a result or the server error appears, the page scrolls so its top is in view. Reason: otherwise the CEO taps "חשב" and may not see that anything happened. This is an M3 requirement, not M1.

## Technical (owner: alice)
- **2026-12-21: ILP with PuLP**, mirroring Rummikub-Champion. Single weighted objective `used − (1/M)·cards`, with `M = ⌊B/min⌋+1`. This keeps the tie-breaker strictly smaller than 1 shekel.
- **2026-12-21: Flask on Render + React/Vite/Tailwind on Netlify.** Netlify can't host a Python server. Render's free tier sleeps after about 15 minutes idle, so the frontend pings `/health` on load.
- **2026-12-21: Brand data lives only in `backend/brands.json`** and is served by `GET /brands`, so adding a store is a one-file change.
- **2026-12-21: Amount handling.**
  - Missing, non-numeric, ≤ 0 or non-finite → 400.
  - Decimals are allowed: the solver uses floor(amount), and `wasted` includes the fraction.
- **2026-12-21: Below the smallest card** returns `success:true` with `status:"below_minimum"`, not an error, so the frontend can show a distinct warning state.
- **2026-12-21: Amount cap ₪10,000** (matches PRODUCT.md). Above that → 400 with a Hebrew message. This keeps the 1/M tie-breaker far above CBC's tolerances. almog must confirm, through the brute-force comparison, that the weighted objective is exact. If it isn't, switch to a two-stage lexicographic solve (max used, then fix it and min cards).
- **2026-12-22: `cards` is an ordered array** `[{"value":200,"count":2}, …]`, sorted by value descending, with only count > 0 entries; `[]` below the minimum. An object keyed by card value would lose the order, because Flask sorts JSON keys (raised by ella).
- **2026-12-22: Solver presolves accepted** (gcd scaling, dominance upper bounds). The weighted 1/M objective was verified exact against a DP for all 7 stores × 1..10,000 (70,000 cases, 0 mismatches), so the two-stage solve is not needed. PuLP is pinned to 3.3.2 (it bundles CBC).
- **2026-12-22: Solver robustness.** CBC gets a time limit, and only "Optimal" is accepted. Otherwise an exact DP fallback runs, so a request never hangs or returns 500 because of the solver.
- **2026-12-22: One `cards` field.** It is the ordered array described above. The extra `breakdown` field and the value→count map from API v2 are removed in API v3.
- **2026-12-21: Design gate.** M1 is static mockups only (`design/`). No app code until the CEO approves the look.
- **2026-12-22: Frontend version pins (M3).** Vite is pinned to 6, because local Node 22.11 is below Vite 7's minimum. lucide-react is pinned to 0.469.0, the icon set the CEO approved in C2. M4: Netlify sets `NODE_VERSION` to 22.12 or later in `netlify.toml`.
- **2026-12-22: motion is kept** for the result fade (about 40 KB gzip, total JS 126 KB gzip). It is in the approved stack, and the size is acceptable for a one-page tool. Swapping it out mid-QA isn't worth the churn. A CSS fade can replace it later if size ever matters.
- **2026-12-22: tailwind-merge only for real overrides.** Plain class joining uses clsx, because twMerge drops `leading-none` next to `text-*` and changed the approved design.
- **2026-12-22: Render config (M4).** gunicorn runs with 2 workers × 4 threads and a 30 s timeout on the 512 MB free instance, in the Frankfurt region, with `runtime: python` and PYTHON_VERSION 3.13.0. CBC's 5 s limit is wall-clock time, so the DP fallback always answers in time. gunicorn can't run on Windows (no fcntl), so it is first exercised on Render.
- **2026-12-22: Root `.gitignore`** excludes env files (except `.env.example`), venvs, node_modules, dist, test output, `design/screenshots/` and `e2e/screenshots/`. The repo is public (CEO decision).

- **2026-12-23: Store list built into the page** (CEO, after launch). Q: On a cold start the CEO saw grey placeholders and the waking line instead of the stores. Decision: the frontend imports `backend/brands.json` at build time instead of calling `GET /brands`, so the stores show at once. `brands.json` stays the only place store data lives; Netlify rebuilds when it changes. Only a calculation can wait for the backend now, and it keeps the waking line after 3 s.
  - Replaces: the store-tile skeleton, the store-list load error with "נסו שוב", the waking line during the store load, and "Reset during a slow store load" (all from 2026-12-22).
  - `GET /brands` stays in the API for other clients and for checks; the site no longer calls it.
  - The CEO chose not to add a keep-awake ping, so the first calculation after ~15 idle minutes still waits for the wake-up.
