import { Check, RefreshCw, WifiOff } from "lucide-react";
import { COPY } from "../lib/copy.js";
import { FieldError } from "./FieldError.jsx";
import { StoreIcon } from "./StoreIcon.jsx";

// Placeholders while /brands loads (layout only, not store data). Their height matches two rows of
// real tiles (phone 2 × 75 px, desktop 160 px in total), so the form doesn't jump when the stores arrive.
const SKELETON_TILES = 7;

/** Step 1: store tiles from GET /brands (design/variant-c2.html). */
export function StorePicker({ status, brands, selectedId, onSelect, onRetry, error, firstRadioRef }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-3 shadow-sm lg:p-4">
      <h2 id="stores-title" className="mb-2 flex items-center gap-1.5 text-sm font-bold lg:text-base">
        <span className="grid size-5 place-items-center rounded-full bg-navy text-[11px] font-black text-white" aria-hidden="true">1</span>
        {COPY.storesLabel}
      </h2>
      <div
        id="stores"
        role="radiogroup"
        aria-labelledby="stores-title"
        aria-describedby="store-error"
        aria-busy={status === "loading" || undefined}
        data-testid="store-list"
        data-status={status}
        className="flex flex-wrap justify-center gap-1.5"
      >
        {status === "ready" &&
          brands.map((s, i) => (
            <StoreTile key={s.id} store={s} selected={s.id === selectedId} onSelect={onSelect} inputRef={i === 0 ? firstRadioRef : undefined} />
          ))}
        {status === "loading" &&
          Array.from({ length: SKELETON_TILES }, (_, i) => (
            <div key={i} className="h-[75px] basis-[calc(25%-0.29rem)] animate-pulse rounded-xl bg-lavender lg:h-[77px]" data-testid="store-skeleton" />
          ))}
        {status === "error" && (
          <div className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-red/40 bg-[#FFF0F1] p-3 text-center" data-testid="stores-load-error">
            <p className="flex items-center gap-1.5 text-sm font-bold text-coral-dark">
              <WifiOff className="size-4 shrink-0" />
              {COPY.errStores}
            </p>
            <button
              id="stores-retry"
              type="button"
              onClick={onRetry}
              data-testid="stores-retry"
              className="flex h-11 items-center gap-1.5 rounded-xl bg-navy px-5 text-sm font-bold text-white transition hover:bg-navy-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-purple/30"
            >
              <RefreshCw className="size-4" />
              {COPY.retry}
            </button>
          </div>
        )}
      </div>
      <FieldError id="store-error" message={error} testId="store-error" />
    </section>
  );
}

function StoreTile({ store: s, selected, onSelect, inputRef }) {
  return (
    <label className="relative basis-[calc(25%-0.29rem)]" data-testid="store-tile" data-store-id={s.id} data-selected={selected}>
      <input
        ref={inputRef}
        type="radio"
        name="store"
        value={s.id}
        checked={selected}
        onChange={() => onSelect(s.id)}
        className="peer sr-only"
      />
      <div className="flex h-full flex-col items-center gap-1 rounded-xl border-2 border-line bg-white px-0.5 py-1.5 text-center transition hover:border-purple/30 peer-checked:border-navy peer-checked:bg-lavender peer-focus-visible:ring-4 peer-focus-visible:ring-purple/30 lg:py-2">
        <span className="grid size-7 place-items-center rounded-lg text-white lg:size-8" style={{ background: s.color }}>
          <StoreIcon name={s.icon} className="size-4" />
        </span>
        <span className="text-xs leading-[1.15] font-bold lg:text-[13px]">{s.name}</span>
        {s.subtitle && <span className="-mt-0.5 text-[10px] leading-tight text-muted">{s.subtitle}</span>}
      </div>
      <span className="brand-grad pointer-events-none absolute -top-1 -left-1 hidden size-5 place-items-center rounded-full text-white shadow peer-checked:grid" aria-hidden="true">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    </label>
  );
}
