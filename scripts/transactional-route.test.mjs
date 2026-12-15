import assert from "node:assert/strict";
import { test } from "node:test";
import { hideStorefrontOverlays, isTransactionalRoute } from "../src/lib/transactional-route.ts";

test("store and service pages keep controls clear of the content", () => {
  for (const path of ["/lojas", "/loja/salao", "/servicos", "/servicos/42", "/admin"]) assert.equal(hideStorefrontOverlays(path), true);
  assert.equal(hideStorefrontOverlays("/produto/camera"), false);
});

test("transactional pages exclude floating controls without affecting the rest of the storefront", () => {
  for (const path of ["/checkout", "/rastrear/", "/conta/encomendas", "/conta/encomendas/123"]) {
    assert.equal(isTransactionalRoute(path), true, path);
  }
  for (const path of ["/", "/conta", "/conta/favoritos", "/checkout-ajuda", "/conta/encomendas-antigas"]) {
    assert.equal(isTransactionalRoute(path), false, path);
  }
});
