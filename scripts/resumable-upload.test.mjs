import assert from "node:assert/strict";
import { test } from "node:test";
import { resumableUpload } from "../src/lib/supabase/resumable-upload.mjs";

const endpoint = "https://storage.example/storage/v1/upload/resumable";
const location = `${endpoint}/session`;
const chunk = 6 * 1024 * 1024;

function context() {
  const saved = new Map();
  const storage = { getItem: (key) => saved.get(key), setItem: (key, value) => saved.set(key, value), removeItem: (key) => saved.delete(key) };
  return { saved, storage, endpoint, file: new Blob([new Uint8Array(chunk + 12)]), objectName: "account/products/file.jpg", contentType: "image/jpeg", token: "test", apiKey: "test" };
}

test("resumes an interrupted upload from the server offset", async () => {
  const data = context();
  let calls = 0;
  await assert.rejects(resumableUpload({ ...data, request: async (_url, init) => {
    calls++;
    if (init.method === "POST") {
      assert.equal(init.headers["Upload-Length"], String(chunk + 12));
      return new Response(null, { status: 201, headers: { Location: location } });
    }
    assert.equal(init.method, "PATCH");
    if (calls === 2) {
      assert.equal(init.body.size, chunk);
      return new Response(null, { status: 204, headers: { "Upload-Offset": String(chunk) } });
    }
    throw new Error("offline");
  } }), /offline/);
  assert.equal(data.saved.size, 1);
  const methods = [];
  assert.equal(await resumableUpload({ ...data, request: async (url, init) => {
    assert.equal(url, location);
    methods.push(init.method);
    if (init.method === "HEAD") return new Response(null, { headers: { "Upload-Offset": String(chunk) } });
    assert.equal(init.headers["Upload-Offset"], String(chunk));
    assert.equal(init.body.size, 12);
    return new Response(null, { status: 204, headers: { "Upload-Offset": String(chunk + 12) } });
  } }), true);
  assert.deepEqual(methods, ["HEAD", "PATCH"]);
  assert.equal(data.saved.size, 0);
});

test("rejects a cross-origin upload location without sending the token there", async () => {
  await assert.rejects(resumableUpload({ ...context(), request: async (url) => {
    assert.equal(url, endpoint);
    return new Response(null, { status: 201, headers: { Location: "https://evil.example/session" } });
  } }), /ligação/);
});
