import assert from "node:assert/strict";
import { test } from "node:test";

test("defaults public URLs to the production domain", async () => {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.NEXT_PUBLIC_SITE_URL;
  try {
    const { SITE_URL } = await import("../src/lib/utils.ts");
    assert.equal(SITE_URL, "https://roquesanteiroexpress.com");
  } finally {
    if (configuredUrl !== undefined) process.env.NEXT_PUBLIC_SITE_URL = configuredUrl;
  }
});
