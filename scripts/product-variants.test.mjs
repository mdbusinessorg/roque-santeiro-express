import assert from "node:assert/strict";
import test from "node:test";
import { cartLineKey, checkoutLines, variantLabel } from "../src/lib/product-variants.ts";
import { listingOptions } from "./seed-roque-retail-variants.mjs";

test("cart and checkout distinguish two sizes of the same product", () => {
  const a = { product_id: "shirt", variant_id: "s", quantity: 2 };
  const b = { product_id: "shirt", variant_id: "l", quantity: 1 };
  assert.notEqual(cartLineKey(a), cartLineKey(b));
  assert.deepEqual(checkoutLines([a, b]), [b, a]);
  assert.deepEqual(checkoutLines([{ product_id: "shirt", quantity: 1 }]), [{ product_id: "shirt", quantity: 1 }]);
  assert.equal(variantLabel({ size: "S", color: "Azul" }), "Azul · S");
});

test("extracts only explicit retailer choice buttons, not descriptive dimensions", () => {
  const html = '<p>Tamanhos</p><p>Dimensões 10 x 20</p><h3>Tamanho</h3><div class="flex flex-wrap gap-2"><button type="button">40</button><button>41</button></div><h3>Cor</h3><div class="flex flex-wrap gap-2"><button>Preto</button></div>';
  assert.deepEqual(listingOptions(html), { sizes: ["40", "41"], colors: ["Preto"] });
  assert.deepEqual(listingOptions("<p>Tamanhos: S · M</p>"), { sizes: [], colors: [] });
});
