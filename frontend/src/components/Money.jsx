import { formatAmount } from "../lib/format.js";

/** ₪ amount, isolated LTR so "₪53" never flips inside Hebrew text (PRODUCT.md section 7). */
export function Money({ value, ...rest }) {
  return (
    <span dir="ltr" className="whitespace-nowrap" {...rest}>
      {`₪${formatAmount(value)}`}
    </span>
  );
}

/** "×{count}" badge text, isolated LTR. */
export function Times({ count }) {
  return <span dir="ltr">{`×${count}`}</span>;
}
