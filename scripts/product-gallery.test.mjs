import assert from "node:assert/strict";
import { test } from "node:test";
import { placeCoverFirst } from "../src/lib/images/gallery-order.ts";

test("a different cover becomes the first image without losing or reordering other angles", () => {
  const photos = ["front", "back", "side", "detail"];
  assert.deepEqual(placeCoverFirst(photos, "side"), ["side", "front", "back", "detail"]);
  assert.deepEqual(photos, ["front", "back", "side", "detail"]);
  assert.equal(placeCoverFirst(photos, "front"), photos);
  assert.equal(placeCoverFirst(photos, "unknown"), photos);
});
