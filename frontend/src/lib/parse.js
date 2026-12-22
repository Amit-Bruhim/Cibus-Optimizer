import { COPY, MAX_AMOUNT } from "./copy.js";

// PRODUCT.md section 7 "Amount parsing": trim; digits with at most one separator (dot or comma) and
// at most 2 digits after it; comma → dot; a leading minus is read so "-5" gets the "≤ 0" error.
const AMOUNT_RE = /^-?\d+(?:[.,]\d{1,2})?$/;

/** @returns {{ value: number } | { error: string }} */
export function parseAmount(raw) {
  const t = String(raw ?? "").trim();
  if (t === "") return { error: COPY.errEmpty };
  if (!AMOUNT_RE.test(t)) return { error: COPY.errNaN };
  const n = Number(t.replace(",", "."));
  if (!(n > 0)) return { error: COPY.errNonPositive }; // also catches -0
  if (n > MAX_AMOUNT) return { error: COPY.errTooLarge };
  return { value: n };
}
