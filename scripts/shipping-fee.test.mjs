import assert from "node:assert/strict";
import { test } from "node:test";
import { consolidatedShippingFee } from "../src/lib/shipping-fee.ts";

test("one standard delivery fee uses the destination and preserves a configured free zone", () => {
  const fees = { rse: 1200, seller: 3500, zones: { Luanda: 0, Huambo: 5000, Benguela: "5000" } };
  assert.equal(consolidatedShippingFee(fees, "Luanda"), 0);
  assert.equal(consolidatedShippingFee(fees, "Huambo"), 5000);
  assert.equal(consolidatedShippingFee(fees, "Benguela"), 5000);
  assert.equal(consolidatedShippingFee(fees, "Outra"), 1200);
  assert.equal(consolidatedShippingFee(null, "Huambo"), 2500);
});
