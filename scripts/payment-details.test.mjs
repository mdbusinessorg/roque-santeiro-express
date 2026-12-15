import assert from "node:assert/strict";
import { test } from "node:test";
import { PAYMENT_METHODS, paymentDestination, paymentSettings } from "../src/lib/payment-details.ts";

test("only bank transfer and cash are available on the legacy unconfigured settings", () => {
  const settings = paymentSettings({ iban: "", beneficiary: "Roque Santeiro Express" });
  assert.deepEqual(PAYMENT_METHODS.filter(method => method === "cash_on_delivery" || paymentDestination(method, settings)), ["transfer", "cash_on_delivery"]);
  assert.equal(paymentDestination("transfer", settings).beneficiary, "MATIAS DOMINGOS");
});

test("receiving settings support disabling a method and normalize valid numbers", () => {
  const settings = paymentSettings({ iban: "", bank_beneficiary: "", paypay_phone: "+244 926 000 000", unitel_money_phone: "invalid" });
  assert.equal(paymentDestination("transfer", settings), null);
  assert.equal(paymentDestination("paypay", settings).value, "926000000");
  assert.equal(paymentDestination("unitel_money", settings), null);
});
