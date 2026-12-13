import assert from "node:assert/strict";
import { test } from "node:test";
import { isTransactionalRoute } from "../src/lib/transactional-route.ts";

test("transactional pages exclude floating controls without affecting the rest of the storefront", () => {
  for (const path of ["/checkout", "/rastrear/", "/conta/encomendas", "/conta/encomendas/123"]) {
    assert.equal(isTransactionalRoute(path), true, path);
  }
  for (const path of ["/", "/conta", "/conta/favoritos", "/checkout-ajuda", "/conta/encomendas-antigas"]) {
    assert.equal(isTransactionalRoute(path), false, path);
  }
});
