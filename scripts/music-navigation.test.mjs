import assert from "node:assert/strict";
import { test } from "node:test";
import { canNavigateWithMusic } from "../src/lib/music-navigation.ts";

const current = "https://roque.example/lojas";
const click = { button: 0, defaultPrevented: false };

test("music can stay mounted through ordinary storefront navigation", () => {
  for (const path of ["/carrinho", "/checkout", "/conta/encomendas/123", "/lojas?categoria=moda", "/categoria/moda#ofertas"]) {
    assert.equal(canNavigateWithMusic(path, current, click, "", false), true, path);
  }
});

test("music navigation preserves browser behaviour for external links, anchors and downloads", () => {
  for (const path of ["/lojas#adesao", "#adesao", "/lojas", "https://elsewhere.example", "//elsewhere.example", "/api/export"]) {
    assert.equal(canNavigateWithMusic(path, current, click, "", false), false, path);
  }
  for (const flags of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { shiftKey: true }, { button: 1 }, { defaultPrevented: true }]) {
    assert.equal(canNavigateWithMusic("/checkout", current, { ...click, ...flags }, "", false), false);
  }
  assert.equal(canNavigateWithMusic("/checkout", current, click, "_blank", false), false);
  assert.equal(canNavigateWithMusic("/checkout", current, click, "", true), false);
});
