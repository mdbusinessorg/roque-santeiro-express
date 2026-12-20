import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export function listingOptions(html) {
  function options(label) {
    const match = html.match(new RegExp(`>${label}</h3>(?:(?!<h3)[\\s\\S])*?<div class="flex flex-wrap gap-2">((?:<button[^>]*>[^<>]+</button>)+)</div>`));
    return [...new Set(Array.from(match?.[1].matchAll(/<button[^>]*>([^<>]+)<\/button>/g) ?? [], m => m[1].trim())
      .filter(value => value && value.length <= 60 && !/[&<>]/.test(value)))];
  }
  return { sizes: options("Tamanho"), colors: options("Cor") };
}

function idFor(...parts) {
  const hex = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

async function main(mode, file) {
  const rows = JSON.parse(await readFile(file, "utf8")).filter(r => r.product.category === "moda" && r.supplier === "Ekton Market");
  const found = [];
  for (const r of rows) {
    const u = new URL(r.url);
    if (u.origin !== "https://ektonmarket.com" || !u.pathname.startsWith("/produto/")) continue;
    const response = await fetch(u, { signal: AbortSignal.timeout(15_000), redirect: "error" });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${u.pathname}`);
    const html = await response.text();
    const { sizes, colors } = listingOptions(html);
    if (!sizes.length) continue;
    const variants = (colors.length ? colors : [null]).flatMap(color => sizes.map(size => ({
      id: idFor(r.url, size, color), size, color, price: null, stock: null, swatch: null, image: null,
    })));
    if (variants.length > 80) throw new Error(`Too many listing options for ${u.pathname}`);
    found.push({ url: r.url, sku: String(r.sku), variants });
  }
  if (mode === "--list") {
    for (const row of found) console.log(row.url, row.variants.map(v => [v.size, v.color].filter(Boolean).join("/")).join(", "));
  } else if (mode === "--apply") {
    if (!process.env.SUPABASE_PAT) throw new Error("Configure a credencial de gestão no ambiente.");
    const literal = JSON.stringify(found).replaceAll("'", "''");
    const query = `with seed as (
      select * from jsonb_to_recordset('${literal}'::jsonb) as v(url text, sku text, variants jsonb)
    ), updated as (
      update public.products p set variants=v.variants from public.roque_product_sources s, seed v, public.stores shop
      where p.id=s.product_id and s.source_url=v.url and s.retailer_sku=v.sku and s.supplier_name='Ekton Market'
      and p.store_id=shop.id and shop.is_official and shop.slug='roque-santeiro-express'
      and p.variants='[]' and p.status='active' returning jsonb_array_length(p.variants) as options
    ) select count(*)::int as updated, sum(options)::int as options from updated`;
    const r = await fetch("https://api.supabase.com/v1/projects/jaoisizjlupbkqiepysm/database/query", {
      method: "POST", headers: { Authorization: `Bearer ${process.env.SUPABASE_PAT}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query }), signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) throw new Error(`Production query HTTP ${r.status}: ${(await r.text()).slice(0, 350)}`);
    console.log(await r.text());
  } else throw new Error("Uso: --list ou --apply <prepared.json>");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2], process.argv[3]);
