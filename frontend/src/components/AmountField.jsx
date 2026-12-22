import { COPY } from "../lib/copy.js";
import { cn } from "../lib/cn.js";
import { FieldError } from "./FieldError.jsx";

/** Step 2: the amount field (design/variant-c2.html). Enter submits the surrounding form. */
export function AmountField({ value, onChange, error, inputRef }) {
  const invalid = Boolean(error);
  return (
    <section className="rounded-2xl border border-line bg-white p-3 shadow-sm lg:p-4">
      <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold lg:text-base">
        <span className="grid size-5 place-items-center rounded-full bg-navy text-[11px] font-black text-white" aria-hidden="true">2</span>
        <label htmlFor="amount">{COPY.amountLabel}</label>
      </h2>
      <div
        id="amount-box"
        data-invalid={invalid || undefined}
        className={cn(
          "flex items-center gap-2 rounded-xl border-2 border-line bg-white px-3 transition focus-within:border-purple focus-within:ring-4 focus-within:ring-purple/10",
          invalid && "border-red bg-[#FFF5F6] ring-4 ring-red/15 focus-within:border-red focus-within:ring-red/15",
        )}
      >
        <input
          ref={inputRef}
          id="amount"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={COPY.amountPlaceholder}
          dir="auto"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby="amount-error"
          aria-invalid={invalid}
          data-testid="amount-input"
          className="h-13 w-full min-w-0 bg-transparent text-right text-4xl font-black tracking-tight placeholder:text-[#A9A5B8] placeholder-shown:text-lg placeholder-shown:font-medium focus:outline-none lg:h-15"
        />
        <span className="text-3xl font-black text-coral" aria-hidden="true">₪</span>
      </div>
      <FieldError id="amount-error" message={error} testId="amount-error" />
    </section>
  );
}
