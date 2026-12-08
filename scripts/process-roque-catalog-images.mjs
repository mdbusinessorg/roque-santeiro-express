import { createHash } from "node:crypto";
import sharp from "sharp";
import { removeWhiteBackground } from "./roque-image-background.mjs";

const mode = process.argv[2];
if (!["--preview", "--apply"].includes(mode) || !process.env.SUPABASE_PAT) {
  throw new Error("Uso (com SUPABASE_PAT): node scripts/process-roque-catalog-images.mjs --preview|--apply");
}
const ref = "jaoisizjlupbkqiepysm";
const management = `https://api.supabase.com/v1/projects/${ref}`;
const storage = `https://${ref}.supabase.co/storage/v1/object`;
const publicMedia = `${storage}/public/media/`;
const managementHeaders = { Authorization: `Bearer ${process.env.SUPABASE_PAT}` };
async function request(url, init = {}) {
  const res = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${new URL(url).hostname}`);
  return res;
}
async function sql(query) {
  return (await request(`${management}/database/query`, {
    method: "POST", headers: { ...managementHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  })).json();
}
const products = await sql(`select p.id, p.images from public.products p join public.stores s on s.id=p.store_id
  where p.status='active' and s.status='approved' and not s.is_demo and cardinality(p.images)>0 order by p.id`);
const totals = { scanned: 0, cutout: 0, preserved: 0, updated: 0, failed: 0 };
let service;
if (mode === "--apply") {
  const keys = await (await request(`${management}/api-keys`, { headers: managementHeaders })).json();
  service = keys.find(({ name, type }) => name === "service_role" && type === "legacy")?.api_key;
  if (!service) throw new Error("Credencial de serviço da Roque em falta.");
}
const sqlString = (s) => "'" + s.replaceAll("'", "''") + "'";
const sqlArray = (items) => `array[${items.map(sqlString).join(",")}]::text[]`;
const updates = [];
for (let i = 0; i < products.length; i += 6) {
  await Promise.all(products.slice(i, i + 6).map(async ({ id, images }) => {
    const replacements = await Promise.all(images.map(async (url) => {
      totals.scanned++;
      if (!url.startsWith(publicMedia) || url.startsWith(publicMedia + "catalog-cutouts/")) {
        totals.preserved++;
        return url;
      }
      try {
        const res = await request(url);
        const image = sharp(Buffer.from(await res.arrayBuffer()), { limitInputPixels: 24_000_000 });
        const meta = await image.metadata();
        if (meta.hasAlpha || (meta.pages ?? 1) > 1) { totals.preserved++; return url; }
        const { data, info: { width, height } } = await image.rotate().resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
          .toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
        const cutout = removeWhiteBackground(data, width, height);
        if (!cutout) { totals.preserved++; return url; }
        totals.cutout++;
        if (!service) return url;
        const imageName = createHash("sha256").update(url).update(cutout).digest("hex");
        const path = `catalog-cutouts/${imageName}.webp`;
        const body = await sharp(cutout, { raw: { width, height, channels: 4 } }).webp({ quality: 87 }).toBuffer();
        await request(`${storage}/media/${path}`, {
          method: "POST", headers: { Authorization: `Bearer ${service}`, apikey: service, "Content-Type": "image/webp", "x-upsert": "true" },
          body,
        });
        return publicMedia + path;
      } catch (error) {
        totals.failed++;
        console.warn(id, error.message);
        return url;
      }
    }));
    if (replacements.some((url, index) => url !== images[index])) {
      updates.push(`(${sqlString(id)}::uuid,${sqlArray(images)},${sqlArray(replacements)})`);
    }
  }));
}
if (updates.length && !totals.failed) {
  const [result] = await sql(`with changed as (
    update public.products p set images=v.replacements
    from (values ${updates.join(",")}) v(id, originals, replacements)
    where p.id=v.id and p.images=v.originals returning p.id
  ) select count(*)::int as updated from changed`);
  totals.updated = result.updated;
  if (totals.updated !== updates.length) throw new Error(`Imagens alteradas em simultâneo; ${totals.updated}/${updates.length} produtos actualizados.`);
}
console.log(JSON.stringify(totals));
if (totals.failed) process.exitCode = 1;
