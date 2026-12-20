import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const data = JSON.parse(readFileSync(new URL("../docs/roque-competitor-reference-seed.json", import.meta.url), "utf8"));

test("the brief's 121 references remain unverified competitor data, not supplier costs", () => {
  assert.equal(data.currency, "AOA");
  assert.equal(data.verification, "unverified");
  assert.equal(data.sourceUrl, null);
  assert.equal(data.checkedAt, null);
  assert.deepEqual(data.references.map(({ id }) => id), Array.from({ length: 121 }, (_, i) => i + 1));
  for (const item of data.references) {
    assert.ok(item.name && item.group);
    assert.ok(Number.isInteger(item.minKz) && item.minKz > 0);
    assert.ok(Number.isInteger(item.maxKz) && item.maxKz >= item.minKz);
    assert.ok(!Object.hasOwn(item, "cost"));
  }
  assert.equal(data.references.find(({ id }) => id === 54).competitor, null);
  assert.deepEqual(data.references.filter(({ minKz, maxKz }) => minKz !== maxKz).map(({ id, minKz, maxKz }) =>
    [id, minKz, maxKz]), [[62, 95000, 105000]]);
});
