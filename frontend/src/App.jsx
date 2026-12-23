import { useEffect, useRef, useState } from "react";
import { Calculator, LoaderCircle, RotateCcw } from "lucide-react";
import { COPY, WAKE_AFTER_MS } from "./lib/copy.js";
import { parseAmount } from "./lib/parse.js";
import { optimize, pingHealth } from "./lib/api.js";
// The store list is built into the page from the backend's own file, so the stores show at once,
// even while the free Render backend is still waking up. backend/brands.json stays the single source.
import BRANDS from "../../backend/brands.json";
import { StorePicker } from "./components/StorePicker.jsx";
import { AmountField } from "./components/AmountField.jsx";
import { ResultPanel } from "./components/ResultPanel.jsx";
import { WakingLine } from "./components/WakingLine.jsx";

const EMPTY = { kind: "empty" };

export default function App() {
  const [storeId, setStoreId] = useState(null);
  const [amount, setAmount] = useState("");
  const [storeError, setStoreError] = useState(null);
  const [amountError, setAmountError] = useState(null);
  // empty | loading | ok | below | error. `reveal` marks an outcome that just arrived from a calculation.
  const [outcome, setOutcome] = useState(EMPTY);
  const [waking, setWaking] = useState(false);

  // The running calculation. `id` changes on every new calculation, reset or edit, so a late
  // response from an older request is ignored (M3 #27). `controller` is non-null while loading.
  const pending = useRef({ id: 0, controller: null, wakeTimer: 0 });
  const started = useRef(false);
  const firstRadioRef = useRef(null);
  const amountRef = useRef(null);
  const resultRef = useRef(null);

  // On load: start waking the backend while the user picks a store, once (the ref also covers StrictMode's double effect).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    pingHealth();
  }, []);

  /** Stop the running calculation, if any. Its response will be ignored. */
  function cancelPending() {
    const p = pending.current;
    p.id += 1;
    p.controller?.abort();
    p.controller = null;
    clearTimeout(p.wakeTimer);
    setWaking(false);
  }

  function clearResult() {
    cancelPending();
    setOutcome((o) => (o.kind === "empty" ? o : EMPTY));
  }

  function selectStore(id) {
    setStoreId(id);
    setStoreError(null);
    clearResult();
  }

  function editAmount(value) {
    setAmount(value);
    setAmountError(null);
    clearResult();
  }

  async function calculate(e) {
    e.preventDefault();
    if (pending.current.controller) return; // already calculating: Enter or a double tap sends nothing

    const parsed = parseAmount(amount);
    const store = BRANDS.find((b) => b.id === storeId);
    const storeErr = store ? null : COPY.errStore;
    setStoreError(storeErr);
    setAmountError(parsed.error ?? null);
    clearResult();
    if (storeErr || parsed.error) {
      (parsed.error ? amountRef.current : firstRadioRef.current)?.focus({ preventScroll: true });
      return;
    }

    const p = pending.current;
    const id = ++p.id;
    const controller = new AbortController();
    p.controller = controller;
    p.wakeTimer = setTimeout(() => { if (pending.current.id === id) setWaking(true); }, WAKE_AFTER_MS);
    setOutcome({ kind: "loading" });

    let next;
    try {
      const data = await optimize(store.id, parsed.value, { signal: controller.signal });
      next = { kind: data.status === "below_minimum" ? "below" : "ok", data, store, reveal: true };
    } catch (err) {
      next = { kind: "error", message: err.message || COPY.errServer, reveal: true };
    }
    if (pending.current.id !== id) return; // reset, edited or replaced while waiting: drop it
    clearTimeout(p.wakeTimer);
    p.controller = null;
    setWaking(false);
    setOutcome(next);
  }

  function resetAll() {
    const isEmpty = !storeId && amount === "" && outcome.kind === "empty" && !storeError && !amountError;
    if (isEmpty) return; // PRODUCT.md 6.5: on the empty page reset does nothing
    cancelPending();
    setStoreId(null);
    setAmount("");
    setStoreError(null);
    setAmountError(null);
    setOutcome(EMPTY);
    firstRadioRef.current?.focus({ preventScroll: true });
  }

  // M3 #21a: after a result, the below-minimum card or the server error appears, bring its top
  // into view when it doesn't fit on screen (the approved C2 rule: only scroll when needed).
  useEffect(() => {
    if (!outcome.reveal || !resultRef.current) return;
    const el = resultRef.current;
    const r = el.getBoundingClientRect();
    if (r.bottom > window.innerHeight + 1 || r.top < 0) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.style.scrollMarginTop = "16px";
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
  }, [outcome]);

  const loading = outcome.kind === "loading";

  return (
    <>
      <div className="brand-grad h-1" aria-hidden="true" />

      <header className="mx-auto max-w-6xl px-4 pt-3 pb-2.5 lg:px-6 lg:pt-5 lg:pb-4">
        <h1 id="title" data-testid="page-title" className="grad-text w-fit pb-0.5 text-[2.5rem] leading-[1.05] font-black tracking-tight whitespace-nowrap lg:text-6xl">
          {COPY.title}
        </h1>
        <p id="subtitle" data-testid="page-subtitle" className="mt-0.5 text-sm font-medium text-muted lg:mt-1.5 lg:text-lg">{COPY.subtitle}</p>
      </header>

      <main className="mx-auto grid max-w-6xl gap-2.5 px-3 pb-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-stretch lg:gap-5 lg:px-6 lg:pb-5">
        {/* Form column (right on desktop, because RTL) */}
        <form id="calc-form" noValidate onSubmit={calculate} data-testid="form-column" className="space-y-2.5 lg:space-y-3">
          <StorePicker
            brands={BRANDS}
            selectedId={storeId}
            onSelect={selectStore}
            error={storeError}
            firstRadioRef={firstRadioRef}
          />

          <AmountField value={amount} onChange={editAmount} error={amountError} inputRef={amountRef} />

          <div>
            <div className="flex gap-2">
              <button
                id="calc"
                type="submit"
                disabled={loading}
                data-testid="calc-button"
                className="brand-grad flex h-12 flex-1 items-center justify-center gap-2 rounded-xl text-lg font-black text-white shadow-lg shadow-purple/25 transition hover:brightness-110 focus-visible:ring-4 focus-visible:ring-navy/40 focus-visible:outline-none active:scale-[.99] disabled:opacity-80 lg:h-14"
              >
                {loading ? <LoaderCircle className="size-5 animate-spin" /> : <Calculator className="size-5" />}
                {loading ? COPY.calcLoading : COPY.calc}
              </button>
              <button
                id="reset"
                type="button"
                onClick={resetAll}
                data-testid="reset-button"
                className="flex h-12 items-center gap-1.5 rounded-xl border-2 border-line bg-white px-4 text-sm font-bold text-navy transition hover:border-navy/40 hover:bg-lavender focus-visible:ring-4 focus-visible:ring-purple/30 focus-visible:outline-none lg:h-14"
              >
                <RotateCcw className="size-4" />
                {COPY.reset}
              </button>
            </div>
            {/* Shown when a calculation waits over 3 s, e.g. while the backend wakes up (M3 #14). */}
            <WakingLine id="waking" show={waking} testId="waking-line" />
          </div>
        </form>

        {/* Result column: stretches to the form column's height on desktop */}
        <section aria-labelledby="result-title" data-testid="result-column" className="lg:flex lg:flex-col">
          <h2 id="result-title" className="sr-only">{COPY.resultTitle}</h2>
          <div id="result" ref={resultRef} aria-live="polite" data-testid="result-area" data-state={outcome.kind} className="grid lg:flex-1">
            <ResultPanel outcome={outcome} />
          </div>
        </section>
      </main>
    </>
  );
}
