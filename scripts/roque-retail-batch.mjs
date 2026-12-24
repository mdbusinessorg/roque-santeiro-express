import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { roquePrice } from "./roque-pricing.mjs";

const ref = "jaoisizjlupbkqiepysm";
const management = `https://api.supabase.com/v1/projects/${ref}`;
const storage = `https://${ref}.supabase.co/storage/v1/object`;
const sources = {
  "NCR Angola": ["www.ncrangola.com", "ncrangola.vteximg.com.br", "ncrangola.vtexassets.com"],
  "Ekton Market": ["ektonmarket.com", "ektonmarket.com"],
  "Ta Cuiar": ["www.tacuiar.com", "cdn.shopify.com", "www.tacuiar.com"],
  "Matendes": ["matendes.com", "matendes.com"],
  "Megáfrica": ["megafrica.ao", "megafrica.ao"],
  "Amana Shopping": ["amanashopping.com", "cdn.shopify.com"],
  "Twisted Media": ["www.twistedmedia.co", "cdn.shopify.com"],
  "Visar": ["www.visar.ao", "cdn.shopify.com"],
};
const priority = ["beleza", "moda", "casa-cozinha", "brinquedos", "electrodomesticos", "desporto-bicicletas"];
const sql = (value) => value == null ? "null" : "'" + String(value).replaceAll("'", "''") + "'";
const hash = (value) => createHash("sha256").update(value).digest("hex").slice(0, 16);
const group = (row) => `${row.supplier}/${row.group || row.category}`;

export const retailIdentity = (name) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "").trim();

export function referencePrice(cost) {
  const cents = Math.round(cost * 100);
  if (!Number.isFinite(cost) || cents < 3 || !Number.isSafeInteger(cents * 140)) throw new Error("Preço de referência inválido.");
  return Math.min(roquePrice(Math.ceil(cost)), Math.floor(cents * 140 / 100) / 100);
}

function approvedUrl(raw, hosts) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || !hosts.includes(url.hostname) || url.port || url.username || url.password) throw new Error("Origem não aprovada.");
  return url;
}

export function productFromRetail(row) {
  if (!row.name?.trim() || !row.description?.trim() || !/^[a-z-]+$/.test(row.category) || !row.sku
    || row.supplierStatus !== "unverified" || !["in_stock", "preorder"].includes(row.availability)
    || !Number.isFinite(Date.parse(row.checkedAt))) throw new Error("Proveniência incompleta.");
  const [retailer, ...imageHosts] = sources[row.supplier] ?? [];
  const url = approvedUrl(row.url, [retailer]);
  url.search = ""; url.hash = "";
  const photos = [...new Set(row.photos.map((photo) => approvedUrl(photo, imageHosts).href))].slice(0, 8);
  if (photos.length === 0) throw new Error("Falta fotografia da referência exacta.");
  const id = hash(url.href);
  const slug = row.name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 65).replace(/^-|-$/g, "");
  return {
    ...row, url: url.href, ean: /^(?:[0-9]{8}|[0-9]{12,14})$/.test(row.ean ?? "") ? row.ean : null,
    photos, product: {
      slug: `roque-${slug}-${id}`, name: row.name,
      description: `${row.description.slice(0, 1600)}\n\nSob encomenda — disponibilidade e prazo a confirmar pela Roque.`,
      category: row.category, stock: 0, cost: row.cost, price: referencePrice(row.cost), source: url.href,
    },
  };
}

async function request(url, options = {}) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: "error", ...options });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${options.method ?? "GET"} ${new URL(url).hostname}${url.startsWith(management) ? ": " + (await r.text()).slice(0, 350) : ""}`);
  return r;
}

async function database(query) {
  return (await request(`${management}/database/query`, { method: "POST",
    headers: { Authorization: `Bearer ${process.env.SUPABASE_PAT}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }) })).json();
}

async function storePhoto(row, url, folder) {
  const image = `lojas/roque-santeiro-express/catalogo/${hash(row.url)}-${hash(url)}.webp`;
  const local = join(folder, image.split("/").at(-1));
  const r = await request(url);
  if (Number(r.headers.get("content-length")) > 18_000_000) throw new Error("Fotografia demasiado grande.");
  const buffer = Buffer.from(await r.arrayBuffer());
  if (buffer.length > 18_000_000) throw new Error("Fotografia demasiado grande.");
  const picture = sharp(buffer, { limitInputPixels: 24_000_000 });
  const metadata = await picture.metadata();
  if (!["jpeg", "png", "webp"].includes(metadata.format) || Math.min(metadata.width, metadata.height) < 160) throw new Error("Fotografia abaixo da resolução mínima.");
  const output = await picture.rotate().flatten({ background: "#fff" }).resize({ width: 900, height: 900, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  await writeFile(local, output);
  return { source: url, local, image, checksum: hash(output) };
}

async function prepare(file, folder, limit) {
  const rows = JSON.parse(await readFile(file, "utf8"));
  const existing = await database(`select p.name, p.brand, r.source_url from public.products p
    join public.stores s on s.id=p.store_id left join public.roque_product_sources r on p.id=r.product_id
    where not s.is_demo and (p.status='active' or r.product_id is not null);`);
  const names = new Set(existing.flatMap(r => [retailIdentity(r.name), retailIdentity(r.name.replace(/^Roque\s*[·-]\s*/i, ""))]));
  const urls = new Set(existing.map(r => r.source_url).filter(Boolean));
  const sourceSkus = new Set();
  const gtins = new Set();
  const groups = new Map();
  for (const candidate of rows) {
    let row;
    try { row = productFromRetail(candidate); } catch (e) { console.warn(candidate.url, e.message); continue; }
    const name = retailIdentity(row.name);
    const sku = `${row.supplier}/${row.sku}`;
    if (names.has(name) || urls.has(row.url) || sourceSkus.has(sku) || (row.ean && gtins.has(row.ean))) continue;
    names.add(name); urls.add(row.url); sourceSkus.add(sku);
    if (row.ean) gtins.add(row.ean);
    const key = group(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  for (const rows of groups.values()) rows.sort((a,b) => a.cost - b.cost || a.url.localeCompare(b.url));
  const batches = [...groups.values()].sort((a,b) => priorityIndex(a[0].category) - priorityIndex(b[0].category) || a[0].supplier.localeCompare(b[0].supplier));
  const ordered = [];
  let available = true;
  for (let i = 0; available; i++) {
    available = false;
    for (const rows of batches) {
      if (rows[i]) { ordered.push(rows[i]); available = true; }
    }
  }
  await mkdir(folder, { recursive: true });
  const ready = [];
  const priorityRows = ordered.filter(r => priority.includes(r.category));
  const selected = [...priorityRows.slice(0, Math.ceil(limit * 0.47)), ...ordered.filter(r => !priority.includes(r.category)), ...priorityRows.slice(Math.ceil(limit * 0.47))];
  const priorityUrls = new Set(priorityRows.slice(0, Math.ceil(limit * 0.47)).map(r => r.url));
  for (let i = 0; i < selected.length && ready.length < limit; i += 8) {
    const done = await Promise.all(selected.slice(i, i + Math.min(8, limit - ready.length)).map(async row => {
      const photos = [];
      for (const url of row.photos) {
        try {
          const next = await storePhoto(row, url, folder);
          if (!photos.some(x => x.checksum === next.checksum)) photos.push(next);
        } catch (e) { console.warn(row.url, e.message); }
      }
      if (!photos.length) return null;
      return { ...row, priority: priorityUrls.has(row.url), photos, product: { ...row.product, images: photos.map(p => `${storage}/public/media/${p.image}`) } };
    }));
    ready.push(...done.filter(Boolean));
    if (i + 8 >= selected.length || ready.length === limit || (i + 8) % 40 === 0) {
      await writeFile(join(folder, "prepared.json"), JSON.stringify(ready, null, 2) + "\n");
      console.log(`${ready.length}/${limit}, ${ready.filter(r => r.photos.length > 1).length} com vários ângulos`);
    }
    if (done.length < 8 && ready.length < limit && i + done.length < selected.length) i -= 8 - done.length;
  }
  if (ready.length !== limit) throw new Error(`Só foi possível preparar ${ready.length} de ${limit} referências.`);
}

const priorityIndex = (category) => priority.includes(category) ? priority.indexOf(category) : priority.length;

async function apply(file, offset, count) {
  const all = JSON.parse(await readFile(file, "utf8"));
  const batch = all.slice(offset, offset + count);
  if (batch.length !== count) throw new Error("O lote tem menos referências do que o solicitado.");
  const headers = { Authorization: `Bearer ${process.env.SUPABASE_PAT}` };
  const keys = await (await request(`${management}/api-keys`, { headers })).json();
  const service = keys.find(({ name, type }) => name === "service_role" && type === "legacy")?.api_key;
  if (!service) throw new Error("Credencial de serviço em falta.");
  const files = batch.flatMap(r => r.photos);
  for (let i = 0; i < files.length; i += 8) {
    await Promise.all(files.slice(i, i + 8).map(async (photo) => {
      const body = await readFile(photo.local);
      if (hash(body) !== photo.checksum) throw new Error("A fotografia preparada mudou.");
      await request(`${storage}/media/${photo.image}`, { method: "POST", body,
        headers: { Authorization: `Bearer ${service}`, apikey: service, "Content-Type": "image/webp", "x-upsert": "true" } });
    }));
  }
  const values = batch.map(row => `(${[row.url, row.supplier, String(row.sku), row.ean, row.checkedAt, row.availability, row.brand || null].map(sql).join(",")},ARRAY[${row.photos.map(p => sql(p.source)).join(",")}])`).join(",");
  const result = await database(`begin;
    select set_config('roque.retail_inserted', public.import_roque_products(${sql(JSON.stringify(batch.map(row => row.product)))}::jsonb)::text, true);
    with provenance as (
      update public.roque_product_sources s set supplier_name=v.supplier, supplier_status='unverified', retailer_sku=v.sku,
        retailer_gtin=v.ean, retailer_availability=v.availability, source_checked_at=v.checked_at::timestamptz, source_image_urls=v.photos
      from (values ${values}) v(url,supplier,sku,ean,checked_at,availability,brand,photos)
      where s.source_url=v.url and s.imported_at=transaction_timestamp()
      returning s.product_id, v.brand
    )
    update public.products p set status='active', brand=coalesce(p.brand,v.brand),
      specs=coalesce(p.specs,'{}'::jsonb) || '{"Disponibilidade":"Sob encomenda"}'::jsonb
    from provenance v where p.id=v.product_id and p.stock=0 and p.status='draft' and cardinality(p.images)>0;
    select current_setting('roque.retail_inserted')::int as inserted, count(*) filter (where p.status='active') as active,
      count(*) filter (where cardinality(p.images)>1) as galleries
    from public.products p join public.roque_product_sources s on s.product_id=p.id
    where s.source_url in (${batch.map(r => sql(r.url)).join(",")});
    commit;`);
  console.log(JSON.stringify(result));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, file, a, b] = process.argv.slice(2);
  if (!process.env.SUPABASE_PAT) throw new Error("Configure a credencial de gestão no ambiente.");
  if (mode === "--prepare" && file && a && Number.isInteger(+b) && +b > 0) await prepare(file, a, +b);
  else if (mode === "--apply" && file && Number.isInteger(+a) && +a >= 0 && Number.isInteger(+b) && +b > 0 && +b <= 50) await apply(file, +a, +b);
  else throw new Error("Uso: --prepare <oportunidades.json> <pasta> <quantidade> | --apply <prepared.json> <offset> <quantidade até 50>");
}
