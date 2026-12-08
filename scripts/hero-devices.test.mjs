import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import sharp from "sharp";

test("the device illustration contains a transparent background and opaque devices", async () => {
  const path = fileURLToPath(new URL("../public/hero-devices.webp", import.meta.url));
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = (x, y) => data[(y * info.width + x) * info.channels + 3];
  for (const [x, y] of [[0, 0], [719, 0], [0, 469], [719, 469]]) assert.equal(alpha(x, y), 0);
  assert.equal(alpha(350, 210), 255);
  assert.equal(alpha(580, 420), 255);
});

for (const product of ["victus", "spacebuds", "oukitel"]) {
  test(`${product} hero photo has a cutout and retains an opaque product`, async () => {
    const path = fileURLToPath(new URL(`../public/hero-${product}.webp`, import.meta.url));
    const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const alpha = (x, y) => data[(y * info.width + x) * info.channels + 3];
    assert.equal(alpha(0, 0), 0);
    assert.equal(alpha(info.width - 1, info.height - 1), 0);
    assert.equal(alpha(Math.floor(info.width / 2), Math.floor(info.height / 2)), 255);
  });
}
