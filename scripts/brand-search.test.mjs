import assert from "node:assert/strict";
import { test } from "node:test";
import { BRAND_ALTERNATE_NAMES, isRoqueBrandSearch } from "../src/lib/brand-search.ts";

test("brand lookups accept the full name, short name, misspellings and accents", () => {
  for (const query of ["Roque Santeiro Express", ...BRAND_ALTERNATE_NAMES, "  Róke-Santeiro   EXPRESS  "]) {
    assert.equal(isRoqueBrandSearch(query), true, query);
  }
});

test("queries for other stores or containing product terms stay in the catalogue search", () => {
  for (const query of [undefined, "express", "roque", "roque santeiro iphone", "nike", "muralha"]) {
    assert.equal(isRoqueBrandSearch(query), false, query);
  }
});
