import assert from "node:assert/strict";
import test from "node:test";
import { instagramProductSource } from "./instagram-product-source.mjs";

test("uses a canonical Instagram post or reel as the product source", () => {
  assert.equal(instagramProductSource("https://instagram.com/p/abc_12?igsh=example"), "https://www.instagram.com/p/abc_12/");
  assert.equal(instagramProductSource("https://www.instagram.com/reel/F-xyz/#comments"), "https://www.instagram.com/reel/F-xyz/");
});

test("rejects profiles, external shops, and lookalike hosts as the product source", () => {
  for (const url of ["https://www.instagram.com/shop/", "https://example.com/p/abc", "https://instagram.com.example.com/p/abc", "http://instagram.com/p/abc"]) {
    assert.throws(() => instagramProductSource(url), /publicação ou reel/);
  }
});
