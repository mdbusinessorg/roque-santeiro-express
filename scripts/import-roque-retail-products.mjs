import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { roquePrice } from "./roque-pricing.mjs";

const [catalogue, selection, folder, mode] = process.argv.slice(2);
if (!catalogue || !selection || !folder || !["--prepare", "--apply"].includes(mode)) {
  throw new Error("Uso: node scripts/import-roque-retail-products.mjs <catálogo> <selecção> <pasta> --prepare|--apply");
}
const ref = "jaoisizjlupbkqiepysm";
const management = `https://api.supabase.com/v1/projects/${ref}`;
const storage = `https://${ref}.supabase.co/storage/v1/object`;
const candidates = JSON.parse(await readFile(catalogue, "utf8"));
const chosen = JSON.parse(await readFile(selection, "utf8"));
const normalized = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const hosts = {
  "www.ncrangola.com": ["ncrangola.vteximg.com.br", "ncrangola.vtexassets.com"],
  "www.angoshop.net": ["www.angoshop.net"],
  "ao.oraimo.com": ["cdn-img.oraimo.com"],
  "zopo.com": ["cdn.shopify.com"],
  "www.visar.ao": ["cdn.shopify.com"],
  "ellau.shop": ["cdn.shopify.com"],
};
const escaped = (s) => "'" + s.replaceAll("'", "''") + "'";
const entries = chosen.map(({ id, name, description }) => {
  const row = candidates[id];
  if (!row || !name?.trim() || !description?.trim() || !/^[a-z-]+$/.test(row.category)) throw new Error(`Dados incompletos no candidato ${id}.`);
  const source = new URL(row.url);
  const photo = new URL(row.photo);
  if ([source, photo].some((url) => url.protocol !== "https:" || url.username || url.password) || !hosts[source.hostname]?.includes(photo.hostname)) throw new Error("Origem não aprovada.");
  source.search = "";
  source.hash = "";
  const hash = createHash("sha256").update(source.href).digest("hex").slice(0, 12);
  const slug = "roque-" + normalized(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 65) + "-" + hash;
  const image = `lojas/roque-santeiro-express/catalogo/${hash}.webp`;
  const audience = ["feminino", "masculino"].includes(row.audience) ? row.audience : null;
  return { supplier: row.supplier, photo: photo.href, file: join(folder, `${id}.webp`), image, brand: row.brand, audience, product: {
    slug, name, description, category: row.category, stock: 0, cost: row.cost, price: roquePrice(Math.ceil(row.cost)), source: source.href,
    images: [`${storage}/public/media/${image}`],
  } };
});
if (new Set(entries.map(({ product }) => product.source)).size !== entries.length || entries.length === 0) throw new Error("A selecção está vazia ou contém duplicados.");

async function request(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} na operação ${init.method ?? "GET"} em ${new URL(url).hostname}`);
  return res;
}

if (mode === "--prepare") {
  await mkdir(folder, { recursive: true });
  const failed = [];
  for (let i = 0; i < entries.length; i += 5) {
    await Promise.all(entries.slice(i, i + 5).map(async ({ photo, file, product }) => {
      try {
        const res = await request(photo, { redirect: "error" });
        const input = Buffer.from(await res.arrayBuffer());
        const transformer = sharp(input, { limitInputPixels: 24_000_000 });
        const metadata = await transformer.metadata();
        if (!["jpeg", "png", "webp"].includes(metadata.format) || Math.min(metadata.width, metadata.height) < 180) throw new Error("Fotografia ausente ou demasiado pequena.");
        await transformer.rotate().flatten({ background: "#fff" }).resize(900, 900, { fit: "contain", background: "#fff" }).webp({ quality: 85 }).toFile(file);
      } catch (error) { failed.push(product.name); console.warn(product.name, error.message); }
    }));
  }
  console.log(`${entries.length - failed.length} fotografias processadas; ${failed.length} rejeitadas.`);
  if (failed.length) process.exitCode = 1;
} else {
  if (!process.env.SUPABASE_PAT) throw new Error("Credencial de gestão da Roque em falta.");
  const photos = await Promise.all(entries.map(({ file }) => readFile(file)));
  const headers = { Authorization: `Bearer ${process.env.SUPABASE_PAT}` };
  const keys = await (await request(`${management}/api-keys`, { headers })).json();
  const service = keys.find(({ name, type }) => name === "service_role" && type === "legacy")?.api_key;
  if (!service) throw new Error("Credencial de serviço da Roque em falta.");
  for (let i = 0; i < entries.length; i += 5) {
    await Promise.all(entries.slice(i, i + 5).map(({ image }, index) => request(`${storage}/media/${image}`, {
      method: "POST", headers: { Authorization: `Bearer ${service}`, apikey: service, "Content-Type": "image/webp", "x-upsert": "true" }, body: photos[i + index],
    })));
  }
  const imported = entries.map(({ product }) => product);
  const values = entries.map(({ product, brand, audience }) => `(${escaped(product.source)},${brand && brand.toLowerCase() !== "genérico" ? escaped(brand) : "null"},${audience ? escaped(audience) : "null"})`).join(",");
  const query = `begin;
    select set_config('roque.retail_inserted', public.import_roque_products(${escaped(JSON.stringify(imported))}::jsonb)::text, true);
    update public.products p set status='active', specs=coalesce(p.specs,'{}'::jsonb) || '{"Disponibilidade":"Sob encomenda"}'::jsonb, brand=coalesce(p.brand,v.brand), audience=coalesce(v.audience,p.audience)
      from public.roque_product_sources s join (values ${values}) v(url,brand,audience) on s.source_url=v.url
      where p.id=s.product_id and p.stock=0 and p.status='draft' and s.imported_at=transaction_timestamp();
    select current_setting('roque.retail_inserted') as imported,
      count(*) filter (where p.status='active' and p.stock=0 and p.specs->>'Disponibilidade'='Sob encomenda') as active_on_request
      from public.products p join public.roque_product_sources s on s.product_id=p.id
      where s.source_url in (${imported.map((p) => escaped(p.source)).join(",")});
    commit;`;
  const result = await (await request(`${management}/database/query`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ query }) })).json();
  console.log(JSON.stringify(result));
  console.table(entries.reduce((totals, { supplier }) => ({ ...totals, [supplier]: (totals[supplier] ?? 0) + 1 }), {}));
  console.log(`${imported[0].name}: ${imported[0].cost} Kz → ${imported[0].price} Kz.`);
}
