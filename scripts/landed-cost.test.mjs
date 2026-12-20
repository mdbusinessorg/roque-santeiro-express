import assert from "node:assert/strict";
import test from "node:test";
import { landedPrice } from "../src/lib/landed-cost.ts";

test("adds all landed costs and rounds the minimum up, not the margin down", () => {
  assert.deepEqual(landedPrice({ supplier_cost: 100, logistics: 12, taxes: 6, packaging: 4, payment_fees: 3, operating_costs: 2, returns_allowance: 1 }, 0.25), { cost: 128, minimum: 170.67 });
  assert.equal(landedPrice({ supplier_cost: 100 }, 1).minimum, null);
});
