// Number and sentence helpers (PRODUCT.md section 7). Pure functions, unit-tested with `npm test`.

/** "1,000" for whole amounts, "3.50" (exactly 2 decimals) when there are agorot. No ₪ sign. */
export function formatAmount(n) {
  return Number.isInteger(n)
    ? n.toLocaleString("en-US")
    : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 1 → "כרטיס אחד", n → "{n} כרטיסים". */
export function cardsWord(n) {
  return n === 1 ? "כרטיס אחד" : `${n} כרטיסים`;
}

/** "ב" + store name, with a hyphen before Latin names ("ב-BE"). */
export function inStore(name) {
  return /^[A-Za-z]/.test(name) ? `ב-${name}` : `ב${name}`;
}
