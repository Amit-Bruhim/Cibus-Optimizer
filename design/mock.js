// Shared logic for the M1 design mockups (design preview only, not app code).
// Each variant page defines window.VIEW (templates) and this file wires up state,
// validation, a tiny exact solver and the state presets. Copy follows docs/PRODUCT.md section 7.

const STORES = [
  { id: "be",       name: "BE",            sub: "שופרסל פארם", icon: "pill",          color: "#7C3AED", cards: [50, 100] },
  { id: "victory",  name: "ויקטורי",        icon: "trophy",        color: "#0284C7", cards: [15, 30, 40, 50, 90, 100, 200] },
  { id: "nitzat",   name: "ניצת הדובדבן",   icon: "cherry",        color: "#E11D48", cards: [20, 30, 40, 50, 90, 100, 150] },
  { id: "yummy",    name: "יאמי",          icon: "cookie",        color: "#C026D3", cards: [40, 100, 150, 200, 300, 400] },
  { id: "shefa",    name: "שפע ברכת השם",   icon: "wheat",         color: "#15803D", cards: [20, 30, 40, 50, 90, 100, 200] },
  { id: "shufersal",name: "שופרסל",         icon: "shopping-cart", color: "#1D4ED8", cards: [15, 20, 30, 40, 50, 100, 200] },
  { id: "king",     name: "קינג סטור",      icon: "crown",         color: "#B45309", cards: [20, 30, 40, 50, 100, 200] },
];

const CHIPS = [50, 100, 200];
const MAX_AMOUNT = 10000;
const WAKE_AFTER_MS = 3000;

const COPY = {
  errStore: "יש לבחור חנות",
  errEmpty: "יש להזין סכום",
  errNaN: "יש להזין מספר, למשל 53 או 53.5",
  errNonPositive: "הסכום חייב להיות גדול מ-0",
  errTooLarge: "הסכום המקסימלי הוא ₪10,000",
  errServer: "משהו השתבש בחישוב. נסו שוב.",
  waking: "השרת מתעורר, זה עשוי לקחת עד דקה...",
  errStores: "לא הצלחנו לטעון את רשימת החנויות",
  retry: "נסו שוב",
};

// Money: ₪ before the number, thousands separator, exactly 2 decimals when there are agorot.
// Isolated LTR so "₪53" never flips inside Hebrew text.
function money(n) {
  const v = Number.isInteger(n)
    ? n.toLocaleString("en-US")
    : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `<span dir="ltr" class="whitespace-nowrap">₪${v}</span>`;
}
function times(n) { return `<span dir="ltr">×${n}</span>`; }
function cardsWord(n) { return n === 1 ? "כרטיס אחד" : `${n} כרטיסים`; }
// "ב" + store name, with a hyphen before Latin names ("ב-BE").
function inStore(s) { return /^[A-Za-z]/.test(s.name) ? `ב-${s.name}` : `ב${s.name}`; }

// Exact solver (same rule as the backend ILP: max used, then fewest cards).
function solve(cards, amount) {
  const B = Math.floor(amount);
  const min = Math.min(...cards);
  if (B < min) return { status: "below_minimum", minCard: min, cards: {}, used: 0, wasted: amount };
  const INF = 1e9, best = new Array(B + 1).fill(INF), from = new Array(B + 1).fill(0);
  best[0] = 0;
  for (let b = 1; b <= B; b++)
    for (const c of cards)
      if (c <= b && best[b - c] + 1 < best[b]) { best[b] = best[b - c] + 1; from[b] = c; }
  let used = B; while (best[used] === INF) used--;
  const out = {}; let b = used;
  while (b > 0) { out[from[b]] = (out[from[b]] || 0) + 1; b -= from[b]; }
  const wasted = Math.round((amount - used) * 100) / 100;
  return { status: "ok", cards: out, used, wasted, numCards: best[used] };
}

// PRODUCT.md section 7: trim, one separator (dot or comma), comma → dot, leading minus allowed.
function parseAmount(raw) {
  const t = raw.trim();
  if (t === "") return { error: COPY.errEmpty };
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return { error: COPY.errNaN };
  const n = Number(t.replace(",", "."));
  if (n <= 0) return { error: COPY.errNonPositive };
  if (n > MAX_AMOUNT) return { error: COPY.errTooLarge };
  return { value: n };
}

const $ = (s) => document.querySelector(s);
const state = { storeId: null, res: null, loading: false, waking: false, serverError: false, storesFailed: false };
let timers = [];

function store() { return STORES.find((s) => s.id === state.storeId); }

function clearResult() {
  timers.forEach(clearTimeout); timers = [];
  state.res = null; state.loading = false; state.waking = false; state.serverError = false;
  renderResult();
}

function renderStores() {
  // Store list failed to load (only variants that define VIEW.storesError show it).
  if (state.storesFailed && VIEW.storesError) {
    $("#stores").innerHTML = VIEW.storesError(COPY.errStores, COPY.retry);
    $("#stores-retry").addEventListener("click", () => { state.storesFailed = false; renderStores(); if (window.lucide) lucide.createIcons(); });
    return;
  }
  $("#stores").innerHTML = STORES.map((s) => VIEW.storeTile(s, s.id === state.storeId)).join("");
  $("#stores").querySelectorAll("input").forEach((el) =>
    el.addEventListener("change", () => { state.storeId = el.value; setFieldError("store", null); clearResult(); }));
}

function renderChips() {
  if (!$("#chips")) return; // variant C has no chips
  $("#chips").innerHTML = CHIPS.map((c) => VIEW.chip(c)).join("");
  $("#chips").querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => { setAmount(b.dataset.v); clearResult(); $("#amount").focus(); }));
}

function setAmount(v) { $("#amount").value = String(v); setFieldError("amount", null); }

// field: "store" | "amount"
function setFieldError(field, msg) {
  const err = $(`#${field}-error`);
  err.innerHTML = msg ? VIEW.errorMsg(msg) : "";
  err.hidden = !msg;
  if (field === "amount") {
    $("#amount").setAttribute("aria-invalid", msg ? "true" : "false");
    $("#amount-box").dataset.invalid = msg ? "1" : "";
  } else {
    $("#stores").dataset.invalid = msg ? "1" : "";
  }
  if (window.lucide) lucide.createIcons();
}

function renderResult() {
  const el = $("#result"), btn = $("#calc");
  btn.disabled = state.loading;
  btn.innerHTML = state.loading ? VIEW.btnLoading() : VIEW.btnIdle();
  $("#waking").innerHTML = state.waking ? VIEW.waking(COPY.waking) : "";
  $("#waking").hidden = !state.waking;
  if (state.loading) el.innerHTML = VIEW.loading();
  else if (state.serverError) el.innerHTML = VIEW.serverError(COPY.errServer);
  else if (!state.res) el.innerHTML = VIEW.empty();
  else if (state.res.status === "below_minimum") el.innerHTML = VIEW.below(state.res, store());
  else el.innerHTML = VIEW.result(state.res, store());
  if (window.lucide) lucide.createIcons();
}

function calculate(instant) {
  const parsed = parseAmount($("#amount").value);
  const storeErr = state.storeId ? null : COPY.errStore;
  setFieldError("store", storeErr);
  setFieldError("amount", parsed.error || null);
  clearResult();
  if (storeErr || parsed.error) { (parsed.error ? $("#amount") : $("#stores input"))?.focus({ preventScroll: true }); return; }
  // ?fail in the URL simulates a server/network failure for the real click flow.
  const fail = new URLSearchParams(location.search).has("fail");
  const done = () => {
    timers.forEach(clearTimeout); timers = [];
    state.loading = false; state.waking = false;
    if (fail) state.serverError = true; else state.res = solve(store().cards, parsed.value);
    renderResult();
  };
  if (instant) return done();
  state.loading = true; renderResult();
  timers.push(setTimeout(() => { state.waking = true; renderResult(); }, WAKE_AFTER_MS));
  timers.push(setTimeout(() => { done(); revealResult(); }, 700)); // pretend latency (a cold Render start can take ~50 s)
}

// PRODUCT.md M3 #21a: after any outcome in the result area (normal, below minimum, server error),
// bring its top into view on small screens. Not called for presets or inline input errors.
function revealResult() {
  // Mock only: the Tailwind browser build styles new classes a moment after the DOM changes,
  // so measure after two frames. (M3 ships prebuilt CSS and won't need this.)
  requestAnimationFrame(() => requestAnimationFrame(revealNow));
}
function revealNow() {
  const el = $("#result");
  const r = el.getBoundingClientRect();
  // A variant can override the rule (C only scrolls when the result doesn't fit on screen).
  const should = VIEW.revealWhen ? VIEW.revealWhen(r) : r.top > innerHeight * 0.55;
  if (should) {
    el.style.scrollMarginTop = "16px";
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

// Reset (variant C): clears the store, the amount, the result and any errors.
function resetAll() {
  const isEmpty = !state.storeId && $("#amount").value === "" && !state.res && !state.loading && !state.serverError
    && $("#store-error").hidden && $("#amount-error").hidden;
  if (isEmpty) return; // PRODUCT.md 6.5: on the empty page reset does nothing
  state.storeId = null;
  renderStores(); setAmount(""); setFieldError("store", null); clearResult();
  $("#stores input")?.focus({ preventScroll: true });
}

// State presets for the CEO preview and for screenshots.
const PRESETS = {
  empty:   { store: null,        amount: "" },
  normal:  { store: "shufersal", amount: "53",  calc: true },
  zero:    { store: "shufersal", amount: "35",  calc: true },
  multi:   { store: "victory",   amount: "245", calc: true },
  stack:   { store: "shufersal", amount: "415", calc: true },
  many:    { store: "victory",   amount: "345", calc: true }, // 4 different card values: the stress case for fitting on one screen
  below:   { store: "yummy",     amount: "35",  calc: true },
  error:   { store: null,        amount: "-20", calc: true },
  loading: { store: "nitzat",    amount: "180", loading: true },
  server:  { store: "shufersal", amount: "53",  server: true },
  storesfail: { store: null,     amount: "",    storesFailed: true },
};

function applyPreset(name) {
  const p = PRESETS[name] || PRESETS.empty;
  state.storeId = p.store; state.storesFailed = !!p.storesFailed;
  renderStores(); setAmount(p.amount); setFieldError("store", null); clearResult();
  if (p.calc) calculate(true);
  else if (p.loading) { state.loading = true; state.waking = true; renderResult(); }
  else if (p.server) { state.serverError = true; renderResult(); }
  document.querySelectorAll("[data-preset]").forEach((a) =>
    a.setAttribute("aria-current", a.dataset.preset === name ? "true" : "false"));
}

document.addEventListener("DOMContentLoaded", () => {
  renderChips();
  $("#calc-form").addEventListener("submit", (e) => { e.preventDefault(); calculate(false); });
  $("#amount").addEventListener("input", () => { setFieldError("amount", null); clearResult(); });
  $("#reset")?.addEventListener("click", resetAll);
  if (new URLSearchParams(location.search).has("clean")) document.documentElement.classList.add("clean");
  applyPreset(location.hash.slice(1) || "empty");
  window.addEventListener("hashchange", () => applyPreset(location.hash.slice(1)));
});
