import assert from "node:assert/strict";
import test from "node:test";
import { roquePrice } from "./roque-pricing.mjs";

test("keeps all three quoted price examples", () => {
  assert.equal(roquePrice(10_000), 16_000);
  assert.equal(roquePrice(15_000), 19_000);
  assert.equal(roquePrice(150_000), 200_000);
});

test("always adds a markup, is monotonic, and returns round Kz prices", () => {
  let previous = 0;
  for (let cost = 1; cost <= 250_000; cost += 127) {
    const sell = roquePrice(cost);
    assert.ok(sell > cost);
    assert.ok(sell >= previous);
    assert.equal(sell % (sell <= 100_000 ? 1_000 : sell <= 200_000 ? 5_000 : 10_000), 0);
    previous = sell;
  }
});

test("rejects non-positive, fractional or non-numeric costs", () => {
  for (const price of [0, -1, 1.5, NaN, Infinity, "10000"]) assert.throws(() => roquePrice(price), TypeError);
});
