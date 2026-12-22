import { test } from "node:test";
import assert from "node:assert/strict";
import { formatAmount, cardsWord, inStore } from "./format.js";

test("formatAmount: thousands separator, exactly 2 decimals with agorot", () => {
  assert.equal(formatAmount(3), "3");
  assert.equal(formatAmount(1000), "1,000");
  assert.equal(formatAmount(10000), "10,000");
  assert.equal(formatAmount(3.5), "3.50");
  assert.equal(formatAmount(0.07), "0.07");
  assert.equal(formatAmount(4.99), "4.99");
  assert.equal(formatAmount(9999.99), "9,999.99");
});

test("cardsWord", () => {
  assert.equal(cardsWord(1), "כרטיס אחד");
  assert.equal(cardsWord(2), "2 כרטיסים");
  assert.equal(cardsWord(50), "50 כרטיסים");
});

test("inStore adds a hyphen before Latin names", () => {
  assert.equal(inStore("BE"), "ב-BE");
  assert.equal(inStore("שופרסל"), "בשופרסל");
  assert.equal(inStore("יאמי"), "ביאמי");
});
