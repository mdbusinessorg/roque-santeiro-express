import assert from "node:assert/strict";
import { test } from "node:test";
import { christmasThemeEnabled } from "../src/lib/christmas-theme.ts";

test("the Christmas theme defaults to on unless the saved setting explicitly disables it", () => {
  assert.equal(christmasThemeEnabled(undefined), true);
  assert.equal(christmasThemeEnabled({ enabled: true }), true);
  assert.equal(christmasThemeEnabled({ enabled: false }), false);
});
