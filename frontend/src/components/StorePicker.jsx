import { Check } from "lucide-react";
import { COPY } from "../lib/copy.js";
import { FieldError } from "./FieldError.jsx";
import { StoreIcon } from "./StoreIcon.jsx";

/** Step 1: store tiles from backend/brands.json, built into the page (design/variant-c2.html). */
export function StorePicker({ brands, selectedId, onSelect, error, firstRadioRef }) {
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
        data-testid="store-list"
        className="flex flex-wrap justify-center gap-1.5"
      >
        {brands.map((s, i) => (
          <StoreTile key={s.id} store={s} selected={s.id === selectedId} onSelect={onSelect} inputRef={i === 0 ? firstRadioRef : undefined} />
        ))}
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
