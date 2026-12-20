import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveShoppingGuide, shoppingGuideProducts, shoppingGuides } from "../src/lib/shopping-guides.ts";

test("every hub and subpage resolves to a distinct canonical path", () => {
  const paths = shoppingGuides.flatMap((hub) => [[], ...hub.topics.map(({ slug }) => [slug])].map((segments) =>
    resolveShoppingGuide(hub.slug, segments).path));
  assert.equal(paths.length, 20);
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(resolveShoppingGuide("categoria", ["moda"]), null);
  assert.equal(resolveShoppingGuide("moda", ["tenis", "outro"]), null);
  assert.equal(resolveShoppingGuide("beleza", ["smartwatches"]), null);
});

test("intent pages match specific products and exclude missing or invalid prices", () => {
  const product = (name, slug, price = 1000) => ({ name, categories: { slug }, price });
  const wireless = product("Auscultadores Creative Zen Bluetooth", "tv-audio");
  const column = product("Coluna Sony Bluetooth", "tv-audio");
  const wired = product("Auscultadores Genius com Jack", "tv-audio");
  assert.deepEqual(shoppingGuideProducts(resolveShoppingGuide("tecnologia", ["fones-bluetooth"]), [
    wireless, column, wired, product("AirPods 4", "tv-audio", 0), product("Fones Bluetooth", "tv-audio", NaN),
  ]), [wireless]);
  assert.deepEqual(shoppingGuideProducts(resolveShoppingGuide("moda", ["bolsas"]), [
    product("Bolsa para portátil", "acessorios"),
  ]), []);
  assert.deepEqual(shoppingGuideProducts(resolveShoppingGuide("moda", ["tenis"]), [
    product("Ténis de caminhada", "moda"),
  ]).map(({ name }) => name), ["Ténis de caminhada"]);
});

test("hubs include matching products from related topics without duplication", () => {
  const testKit = { name: "Teste de gravidez", price: 2000, categories: { slug: "farmacia" } };
  const other = { name: "Ligadura", price: 500, categories: { slug: "farmacia" } };
  assert.deepEqual(shoppingGuideProducts(resolveShoppingGuide("cuidados-femininos"), [testKit, other]), [testKit]);
  const oven = { name: "Forno de encastre", price: 150000, categories: { slug: "electrodomesticos" } };
  assert.deepEqual(shoppingGuideProducts(resolveShoppingGuide("casa"), [oven]), [oven]);
});
