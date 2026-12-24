// Varredura paralela OCR: números de telefone visíveis nas fotos principais
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { createWorker } = require("tesseract.js");
const { createClient } = require("@supabase/supabase-js");

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").filter(l => l.includes("=")).map(l => [l.split("=")[0].trim(), l.split("=").slice(1).join("=").trim()]));
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });

function phonesIn(text) {
  const flat = text.replace(/[^\d+]/g, "");
  const hits = new Set();
  for (const m of flat.matchAll(/(?:\+?244)?9\d{8}/g)) hits.add(m[0]);
  return [...hits];
}

const { data } = await sb.from("products").select("id,name,slug,images,stores(name)").eq("status", "active").order("created_at", { ascending: true }).limit(1200);
const list = (data ?? []).filter(p => p.images?.length);
console.log("total:", list.length);

const WORKERS = 4;
const flagged = [];
let done = 0;
async function scan(slice) {
  const worker = await createWorker("eng");
  for (const p of slice) {
    try {
      const img = await fetch(p.images[0], { signal: AbortSignal.timeout(15000) }).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error("img")));
      const { data: out } = await worker.recognize(Buffer.from(img));
      const phones = phonesIn(out.text);
      if (phones.length) {
        flagged.push({ id: p.id, slug: p.slug, name: p.name, store: p.stores?.name, phones });
        console.log("FLAG", p.slug, phones.join(","));
      }
    } catch {}
    done++;
    if (done % 40 === 0) console.log("progresso", done + "/" + list.length);
  }
  await worker.terminate();
}
const slices = Array.from({ length: WORKERS }, (_, i) => list.filter((_, k) => k % WORKERS === i));
await Promise.all(slices.map(scan));
writeFileSync("scripts/whatsapp-photo-flags.json", JSON.stringify(flagged, null, 2));
console.log("assinalados:", flagged.length);
