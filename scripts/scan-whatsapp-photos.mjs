// Varre as fotos principais do catálogo à procura de números de telefone visíveis (OCR)
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { createWorker } = require("tesseract.js");
const { createClient } = require("@supabase/supabase-js");

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").filter(l => l.includes("=")).map(l => [l.split("=")[0].trim(), l.split("=").slice(1).join("=").trim()]));
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });

const limit = Number(process.argv[2]) || 0;
const only = process.argv[3] || "";

function phonesIn(text) {
  const flat = text.replace(/[^\d+]/g, "");
  const hits = new Set();
  // 9XX XXX XXX angolano, com ou sem +244/00244
  for (const m of flat.matchAll(/(?:\+?244)?9\d{8}/g)) hits.add(m[0]);
  // sequências de 9+ dígitos mesmo separadas (o flat já junta)
  for (const m of flat.matchAll(/(?<!\+?244)\b9\d{8}\b/g)) hits.add(m[0]);
  return [...hits];
}

const { data } = await sb.from("products").select("id,name,slug,images,stores(name)").eq("status", "active").order("created_at", { ascending: false }).limit(1200);
let list = (data ?? []).filter(p => p.images?.length);
if (only) list = list.filter(p => p.id === only || p.slug === only);
if (limit) list = list.slice(0, limit);
console.log("produtos a verificar:", list.length);

const worker = await createWorker("eng");
const flagged = [];
let done = 0;
for (const p of list) {
  done++;
  const url = p.images[0];
  try {
    const img = await fetch(url, { signal: AbortSignal.timeout(15000) }).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error("img " + r.status)));
    const { data: out } = await worker.recognize(Buffer.from(img));
    const phones = phonesIn(out.text);
    if (phones.length) {
      flagged.push({ id: p.id, slug: p.slug, name: p.name, store: p.stores?.name, phones, image: url });
      console.log("FLAG", p.slug, phones.join(","), "|", p.name.slice(0, 60));
    }
  } catch (e) { console.error("erro", p.slug, e.message); }
  if (done % 25 === 0) console.log("progresso", done + "/" + list.length);
}
await worker.terminate();
writeFileSync("scripts/whatsapp-photo-flags.json", JSON.stringify(flagged, null, 2));
console.log("assinalados:", flagged.length, "→ scripts/whatsapp-photo-flags.json");
