import { writeFile } from "node:fs/promises";

// Descobre produtos reais em lojas angolanas (Shopify) para os guias de compras:
// bonecas, carrinhos de brincar, jogos educativos, bolsas, skincare e maquilhagem.
// Saída: oportunidades no formato consumido por scripts/roque-retail-batch.mjs.
const file = process.argv[2];
if (!file) throw new Error("Indique o caminho do JSON de oportunidades.");

const text = (value = "") => String(value).replace(/<[^>]*>/g, " ").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const norm = (s = "") => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

async function collection(base, handle, pages = 3) {
  const out = [];
  for (let page = 1; page <= pages; page++) {
    const res = await fetch(`${base}/collections/${handle}/products.json?limit=250&page=${page}`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) break;
    const { products } = await res.json();
    if (!products?.length) break;
    out.push(...products);
    if (products.length < 250) break;
  }
  return out;
}

function cleanTitle(title) {
  return text(title)
    .replace(/\s*[-–—]\s*\((?:[A-Z0-9]{4,}|\d{10,})\)\s*$/i, "")
    .replace(/\s*\((?:[A-Z]{2,4}\d[A-Z0-9-]{3,}|\d{10,})\)\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const output = new Map();
const checkedAt = new Date().toISOString();
function add(base, supplier, groupKey, category, p) {
  const variant = p.variants?.find((v) => v.available && Number(v.price) > 0) ?? p.variants?.[0];
  const cost = Number(variant?.price);
  const photos = (p.images ?? []).map((i) => i.src).filter(Boolean).slice(0, 4);
  if (!cost || !photos.length || !p.title || !p.handle) return;
  if (!variant?.available) return;
  const url = `${base}/products/${p.handle}`;
  if (output.has(url)) return;
  const name = cleanTitle(p.title);
  if (name.length < 8) return;
  const details = text(p.body_html).slice(0, 700);
  const description = details.length >= 60 ? details
    : `${name}. Referência da loja ${supplier}, em Angola; consulte as fotografias e as características indicadas pelo vendedor.`;
  output.set(url, {
    supplier, group: groupKey, url, name, cost, photos, category,
    sku: variant.sku || String(p.id), ean: /^\d{8,14}$/.test(String(variant.barcode ?? "")) ? String(variant.barcode) : null,
    brand: p.vendor && !/^(amana|twisted|visar)/i.test(p.vendor) ? text(p.vendor) : null,
    description, availability: "in_stock", supplierStatus: "unverified", checkedAt,
  });
}

const AMANA = "https://amanashopping.com";
const TWISTED = "https://www.twistedmedia.co";
const VISAR = "https://www.visar.ao";

const isToyCar = (n) => /\b(carrinho|carro de brincar|toy car|hot wheels|matchbox|diecast|monster truck|jeep|rc car|remote control car|pista)\b/.test(n) && !/bebe|stroller|alcofa|cadeirinha|baby/.test(n);
const isDoll = (n) => /boneca|barbie|baby alive|princess doll|doll\b|dolls\b|lol surprise|bebe reborn|reborn/.test(n) && !/berco para|carrinho de bonecas|andarilho/.test(n);
const isEdu = (n) => /lego|puzzle|quebra cabeca|blocos? de construcao|building blocks?|educativo|educational|jogo de memoria|memory game|magnetic blocks|kit de construcao|construction set/.test(n);
const isBeauty = (n) => /skincare|serum|creme facial|face cream|moisturiz|cleanser|toner|mascara|batom|lipstick|lip gloss|eyeshadow|paleta|palette|foundation|base de maquilhagem|blush|eyeliner|maquilhagem|makeup|make-up|sheet mask|face mask|esfoliante|hidratante facial|protector solar|sunscreen/.test(n);

const tasks = [
  [AMANA, "Amana Shopping", "toys", "brinquedos", "toys", 4, (n) => isDoll(n) || isToyCar(n) || isEdu(n)],
  [TWISTED, "Twisted Media", "brinquedos", "brinquedos", "brinquedos", 2, (n) => isDoll(n) || isToyCar(n) || isEdu(n)],
  [VISAR, "Visar", "bolsas", "moda", "bolsas-de-senhora", 2, () => true],
  [AMANA, "Amana Shopping", "cosmetics", "beleza", "cosmetics", 3, isBeauty],
  [AMANA, "Amana Shopping", "face-body", "beleza", "face-and-body-products", 2, isBeauty],
];

for (const [base, supplier, groupKey, category, handle, pages, keep] of tasks) {
  try {
    const products = await collection(base, handle, pages);
    let count = 0;
    for (const p of products) {
      const n = norm(p.title);
      if (!keep(n)) continue;
      const before = output.size;
      add(base, supplier, groupKey, category, p);
      if (output.size > before) count++;
    }
    console.log(`${supplier}/${handle}: ${count} candidatos`);
  } catch (error) { console.warn(handle, error.message); }
}

await writeFile(file, JSON.stringify([...output.values()], null, 1));
const counts = {};
for (const row of output.values()) counts[row.category] = (counts[row.category] ?? 0) + 1;
console.log("total:", output.size, counts);
