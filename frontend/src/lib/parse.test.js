import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAmount } from "./parse.js";
import { COPY } from "./copy.js";

const ok = (raw, value) => assert.deepEqual(parseAmount(raw), { value }, `"${raw}"`);
const err = (raw, error) => assert.deepEqual(parseAmount(raw), { error }, `"${raw}"`);

test("valid amounts (PRODUCT.md section 7, M3 #9, #10b)", () => {
  ok("53", 53);
  ok("53.5", 53.5);
  ok("53,5", 53.5);
  ok("53.50", 53.5);
  ok("53,50", 53.5);
  ok("14.99", 14.99);
  ok("  53  ", 53);
  ok("0.01", 0.01);
  ok("10000", 10000);
  ok("1,00", 1);
});

test('"1,000" is not a number: a comma counts like a dot, so 3 decimals (dana, 2026-12-22, M3 #9)', () => {
  err("1,000", COPY.errNaN);
});

test("empty amount (M3 #8)", () => {
  err("", COPY.errEmpty);
  err("   ", COPY.errEmpty);
});

test("not a number, including more than 2 decimals (M3 #9)", () => {
  for (const raw of ["abc", "5a", "₪53", "1e3", "5..3", "5,,3", "1,000.5", "14.999", "53.500", "53.", ".5", "+5", "-", "5 3", "Infinity", "NaN"]) {
    err(raw, COPY.errNaN);
  }
});

test("zero or negative (M3 #10)", () => {
  for (const raw of ["0", "-5", "-0", "0.00", "-0.01", "-53,5"]) err(raw, COPY.errNonPositive);
});

test("too large (M3 #10a)", () => {
  err("10000.01", COPY.errTooLarge);
  err("50000", COPY.errTooLarge);
});
