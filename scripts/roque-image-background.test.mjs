import assert from "node:assert/strict";
import { test } from "node:test";
import { removeWhiteBackground } from "./roque-image-background.mjs";

test("removes a clean white studio background but retains whites inside an object", () => {
  const image = Buffer.alloc(12 * 12 * 3, 255);
  for (let y = 3; y <= 8; y++) {
    for (let x = 3; x <= 8; x++) {
      if (x === 3 || x === 8 || y === 3 || y === 8) image.fill(30, (y * 12 + x) * 3, (y * 12 + x + 1) * 3);
    }
  }
  const alpha = removeWhiteBackground(image, 12, 12);
  assert.equal(alpha[3], 0);
  assert.equal(alpha[(12 * 3 + 3) * 4 + 3], 255);
  assert.equal(alpha[(12 * 4 + 4) * 4 + 3], 255);
});

test("does not touch lifestyle photos or an almost empty studio image", () => {
  assert.equal(removeWhiteBackground(Buffer.alloc(12 * 12 * 3, 170), 12, 12), null);
  assert.equal(removeWhiteBackground(Buffer.alloc(12 * 12 * 3, 255), 12, 12), null);
});
