import assert from "node:assert/strict";
import { test } from "node:test";
import { isOnRequest } from "../src/lib/product-availability.ts";

test("only explicitly marked products without local stock are order requests", () => {
  const specs = { Disponibilidade: "Sob encomenda" };
  assert.equal(isOnRequest({ stock: 0, specs }), true);
  assert.equal(isOnRequest({ stock: 1, specs }), false);
  assert.equal(isOnRequest({ stock: 0, specs: {} }), false);
});
