import assert from "node:assert/strict";
import { test } from "node:test";
import { productFromRetail, referencePrice, retailIdentity } from "./roque-retail-batch.mjs";

const candidate = {
  name: "Bálsamo facial — 50 ml", description: "Bálsamo de limpeza facial de 50 ml.", category: "beleza",
  sku: "TEST-123", ean: "0123456789012", cost: 1049.95, checkedAt: "2026-12-20T12:00:00Z",
  url: "https://ektonmarket.com/produto/test-123?utm_source=search",
  photos: ["https://ektonmarket.com/__l5e/assets-v1/front.webp", "https://ektonmarket.com/__l5e/assets-v1/side.webp",
    "https://ektonmarket.com/__l5e/assets-v1/front.webp"],
  supplier: "Ekton Market", supplierStatus: "unverified", availability: "in_stock",
};

test("retail import preserves listing and angle provenance without claiming Roque stock", () => {
  const row = productFromRetail(candidate);
  assert.equal(row.product.source, "https://ektonmarket.com/produto/test-123");
  assert.equal(row.product.cost, 1049.95);
  assert.equal(row.product.stock, 0);
  assert.equal(row.ean, candidate.ean);
  assert.deepEqual(row.photos, candidate.photos.slice(0, 2));
  assert.match(row.product.description, /disponibilidade e prazo a confirmar/);
  assert.equal(retailIdentity(candidate.name), retailIdentity("Balsamo facial 50 mL"));
});

test("reference markup is positive and never rounds beyond the 40% ceiling", () => {
  for (const cost of [102.33, 1950.11, 10_000, 25_800.39, 1_399_000.91]) {
    assert.ok(referencePrice(cost) > cost);
    assert.ok(Math.round(referencePrice(cost) * 100) <= Math.floor(Math.round(cost * 100) * 1.4 + 1e-8));
  }
  assert.equal(referencePrice(10_000), 14_000);
  assert.throws(() => referencePrice(-10), /inválido/);
});

test("rejects photos outside the source listing's approved hosts and incomplete provenance", () => {
  assert.throws(() => productFromRetail({ ...candidate, photos: ["https://elsewhere.example/product.webp"] }), /Origem/);
  assert.throws(() => productFromRetail({ ...candidate, photos: [] }), /Falta fotografia/);
  assert.throws(() => productFromRetail({ ...candidate, supplierStatus: "verified" }), /Proveniência/);
  assert.throws(() => productFromRetail({ ...candidate, checkedAt: "unknown" }), /Proveniência/);
});
