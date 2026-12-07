import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { roquePrice } from "./roque-pricing.mjs";
import { instagramProductSource } from "./instagram-product-source.mjs";

const [file, mode, ...extra] = process.argv.slice(2);
if (!file || extra.length || (mode && mode !== "--apply")) {
  console.error("Uso: node scripts/import-roque-products.mjs <catalogo.json> [--apply]");
  process.exit(1);
}

function link(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Use URLs HTTPS públicas.");
  return url.href;
}

const rows = JSON.parse(await readFile(file, "utf8"));
if (!Array.isArray(rows)) throw new Error("O ficheiro deve conter uma lista de produtos reais.");
if (rows.length === 0) {
  console.log("Não há produtos verificados do Instagram para importar. Nenhum produto gravado.");
  process.exit(0);
}
const seen = new Set();
const products = rows.map(({ name, description, costKz, sourceUrl, photos, categorySlug, stock }, i) => {
  if (typeof name !== "string" || !name.trim() || typeof description !== "string" || !description.trim()
    || !Array.isArray(photos) || !photos.length || photos.length > 8 || !Number.isInteger(stock) || stock < 0
    || (categorySlug && !/^[a-z0-9-]+$/.test(categorySlug))) throw new Error(`Produto ${i + 1}: dados incompletos ou inválidos.`);
  const source = instagramProductSource(sourceUrl);
  if (seen.has(source)) throw new Error(`Produto ${i + 1}: URL de origem duplicada.`);
  seen.add(source);
  const label = name.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
  return {
    slug: `roque-${label || "produto"}-${createHash("sha256").update(source).digest("hex").slice(0, 12)}`,
    name: name.trim(), description: description.trim(), price: roquePrice(costKz), cost: costKz,
    source, images: photos.map(link), category: categorySlug || null, stock,
  };
});

if (mode !== "--apply") {
  console.table(products.map(({ name, source, cost, price, stock }) => ({ name, source, cost, price, stock })));
  console.log("Simulação: nenhum produto gravado.");
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url !== "https://jaoisizjlupbkqiepysm.supabase.co" || !key) throw new Error("São necessárias credenciais de serviço do projecto Roque.");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc("import_roque_products", { p_products: products });
  if (error) throw new Error(`Importação anulada: ${error.message}`);
  console.log(`${data} produtos novos importados para a loja oficial.`);
}
