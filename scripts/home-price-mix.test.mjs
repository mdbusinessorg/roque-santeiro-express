import assert from "node:assert/strict";
import { test } from "node:test";
import { mixByPrice } from "../src/lib/data/mix.ts";

const item = (price, store_id = "roque", category_id = "tech") => ({ price, store_id, category_id });

test("interleaves price tiers while preferring other stores and categories", () => {
  const input = [item(500), item(600, "partner", "home"), item(200), item(300, "partner", "home"), item(10), item(20)];
  const result = mixByPrice(input);
  assert.deepEqual(result.map(p => p.price), [10, 300, 500, 20, 200, 600]);
  assert.deepEqual(new Set(result), new Set(input));
});

test("handles empty or small selections and groups identical prices together", () => {
  assert.deepEqual(mixByPrice([]), []);
  const input = [item(300), item(300), item(10), item(10)];
  assert.deepEqual(mixByPrice(input).map(p => p.price), [10, 300, 10, 300]);
});
