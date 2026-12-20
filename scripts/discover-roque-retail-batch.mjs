import { writeFile } from "node:fs/promises";

const ncr = "https://www.ncrangola.com";
const ekton = "https://ektonmarket.com";
const taCuiar = "https://www.tacuiar.com";
const megafrica = "https://megafrica.ao";
const title = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const checkedAt = new Date().toISOString();
const destination = process.argv[2];
if (!destination) throw new Error("Uso: node scripts/discover-roque-retail-batch.mjs <oportunidades.json>");
const get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: "error" });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${url}`);
  return r;
};
async function pool(items, n, run) {
  const result = [];
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < items.length) {
      const i = next++;
      try { result[i] = await run(items[i]); } catch (e) { console.error(e.message, items[i]); }
    }
  }));
  return result.filter(Boolean);
}
function ncrCategory(path, name) {
  const top = fold(path.split("/").filter(Boolean)[0] ?? "");
  const aliases = {
    informatica: "informatica", "smartphones e tablets": "telemoveis", electrodomesticos: "electrodomesticos",
    "imagem e som": "tv-audio", energia: "electronica", "seguranca electronica": "electronica",
    "escritorio e papelaria": "diversos", "jogos, consolas e desporto": "desporto-bicicletas",
    "beleza e saude": "beleza",
  };
  if (top === "electrodomesticos" && /\b(panelas?|frigideiras?|formas?|talheres|tabuas?|organizadores?|pratos?|facas?|utensilios?)\b/.test(fold(name))) return "casa-cozinha";
  return aliases[top];
}
const exclude = /\b(medicamento|suplemento|teste de gravidez|termometro|oximetro|glicemia|monitor de pressao|nebulizador|seringa|dispositivo medico|vigilancia oculta|airsoft)\b/;
function ncrRow(p) {
  if (p.items?.length !== 1) return;
  const [item] = p.items;
  const offers = item.sellers.filter(s => s.sellerId === "1" && s.commertialOffer.IsAvailable && s.commertialOffer.Price > 0);
  const path = p.categories?.[0] ?? "";
  const name = title(p.productName);
  const category = ncrCategory(path, name);
  const photos = [...new Set(item.images?.map(img => img.imageUrl))].filter(url => /^https:\/\/ncrangola\.(?:vteximg\.com\.br|vtexassets\.com)\//.test(url));
  if (!category || !name || offers.length !== 1 || !photos.length || !p.link.startsWith(ncr + "/") || exclude.test(fold(name + " " + path))) return;
  return { name, category, group: path.split("/").filter(Boolean).at(-1), url: p.link, cost: offers[0].commertialOffer.Price, sku: item.itemId, ean: item.ean || null,
    brand: p.brand, description: title(p.description) || name, photos, supplier: "NCR Angola", supplierStatus: "unverified", checkedAt, availability: "in_stock" };
}
function ektonRow(t, url) {
  const p = [...t.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => JSON.parse(m[1])).find(x => x["@type"] === "Product");
  const name = title(p?.name);
  const group = title(p?.category);
  const descr = title(p?.description);
  const key = fold(group + " " + name);
  const photos = Array.isArray(p?.image) ? [...new Set(p.image)].filter(img =>
    /^https:\/\/ektonmarket\.com\/__l5e\/assets-v1\//.test(img) && !/partilha|placeholder|generic[oa]|fallback|\.svg$/i.test(img)) : [];
  if (!name || !photos.length || p.offers?.url !== url || p.offers.priceCurrency !== "AOA"
    || !["https://schema.org/InStock", "https://schema.org/PreOrder"].includes(p.offers.availability) || p.offers.seller?.name !== "Ekton Market"
    || !Number.isFinite(p.offers.price) || p.offers.price <= 0 || !p.sku || exclude.test(key)
    || /referencia estruturada|fabricante a confirmar|catalogo de referencia/.test(fold(descr))) return;
  const category = /calca(dos?|s)|tenis|bolsas|moda|acessorios femininos/.test(key) ? "moda"
    : /pele|maquilhagem|beleza|higiene\s+(?:feminina|menstrual)|absorvente|penso higienico/.test(key) ? "beleza"
    : /organizad|organizac|cozinha/.test(key) ? "casa-cozinha" : null;
  if (!category) return;
  return { name, category, group, url, cost: p.offers.price, sku: p.sku, ean: p.gtin13 || p.gtin || null, brand: p.brand?.name,
    description: descr || name, photos, supplier: "Ekton Market", supplierStatus: "unverified", checkedAt, availability: p.offers.availability.endsWith("/InStock") ? "in_stock" : "preorder" };
}
function taCuiarRow(p) {
  if (!p.available || p.variants?.length !== 1) return;
  const [v] = p.variants;
  const name = title(p.title);
  const key = fold(name);
  const category = /\b(penso|pensos|tampao|tampoes|absorventes?|protec(?:tor|tores) diarios?)\b/.test(key) && !/incontinencia|ferida|esteril/.test(key) ? "beleza"
    : /\b(organizad(?:or|ora|ores)|organiza(?:cao|dor)|caixa de arrumacao)\b/.test(key) ? "casa-cozinha" : null;
  const photos = [...new Set(p.images?.map(src => new URL(src, taCuiar).href))].filter(src => !/placeholder|generic|no-image/i.test(src));
  if (!category || !name || !v.available || !(p.price > 0) || !photos.length || exclude.test(key)) return;
  return { name, category, group: title(p.type), url: taCuiar + p.url, cost: p.price / 100, sku: v.sku || String(v.id), ean: v.barcode || null,
    brand: title(p.vendor), description: name, photos, supplier: "Ta Cuiar", supplierStatus: "unverified", checkedAt, availability: "preorder" };
}
const terms = ["skincare", "sérum facial", "protetor solar facial", "limpeza facial", "maquilhagem", "batom", "base facial", "tenis", "bolsa", "organização", "organizador para casa", "penso higiénico", "absorvente", "higiene menstrual", "teste de gravidez"];
const [ncrRows, ektonRows, taCuiarRows, toyRows] = await Promise.all([
  pool(Array.from({ length: 33 }, (_, i) => i * 50), 4, async (offset) =>
    (await (await get(`${ncr}/api/catalog_system/pub/products/search?_from=${offset}&_to=${offset+49}`)).json()).map(ncrRow).filter(Boolean)),
  (async () => {
    const listings = await pool(terms, 3, async (term) => {
      const t = await (await get(`${ekton}/produtos?q=${encodeURIComponent(term)}`)).text();
      return [...t.matchAll(/href="(\/produto\/[a-z0-9-]+)"/gi)].map(m => ekton + m[1]);
    });
    return pool([...new Set(listings.flat())], 3, async (url) => ektonRow(await (await get(url)).text(), url));
  })(),
  (async () => {
    const known = "/products/carefree-penso-plus-large-20un3574661487595";
    const lists = await pool(["organizador", "carefree", "penso higiénico", "always", "absorvente"], 3, async term => {
      const data = await (await get(`${taCuiar}/search/suggest.json?q=${encodeURIComponent(term)}&resources[type]=product&resources[limit]=10`)).json();
      return data.resources.results.products.map(p => p.url.split("?")[0]);
    });
    return pool([...new Set([known, ...lists.flat()])], 3, async p => taCuiarRow(await (await get(taCuiar + p + ".js")).json()));
  })(),
  (async () => {
    const sitemap = await (await get(megafrica + "/sitemap.xml")).text();
    const urls = [...new Set([...sitemap.matchAll(/<loc>(https:\/\/megafrica\.ao\/brinquedo-lego-\d+)<\/loc>/g)].map(m => m[1]))];
    return pool(urls, 3, async (url) => {
      const html = await (await get(url)).text();
      const nodes = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]
        .flatMap(m => JSON.parse(m[1])["@graph"] ?? []);
      const product = nodes.find(p => p["@type"] === "Product" && p.url === url);
      const page = nodes.find(p => p["@type"] === "WebPage" && p.url === url);
      const sku = url.split("-").at(-1);
      const imagePattern = new RegExp(`^https://megafrica\\.ao/assets/img/lego/catalogo/${sku}[-.]`);
      const photos = Array.isArray(product?.image) ? product.image.filter(photo => imagePattern.test(photo)) : [];
      const offer = product?.offers;
      if (!product?.name || product.sku !== sku || !photos.length || !/dispon[ií]vel por consulta/i.test(page?.description ?? "")
        || offer?.url !== url || offer.priceCurrency !== "AOA" || offer.seller?.["@id"] !== megafrica + "/#organization"
        || !(Number(offer.price) > 0) || !Number.isFinite(Number(offer.price))) return;
      return { name: title(product.name), description: title(product.description) || title(product.name), category: "brinquedos", group: "LEGO",
        url, cost: Number(offer.price), sku, ean: product.gtin13 || null, brand: "LEGO", photos, supplier: "Megáfrica",
        supplierStatus: "unverified", checkedAt, availability: "preorder" };
    });
  })().catch(error => { console.error(error.message); return []; }),
]);
const rows = [...ektonRows, ...taCuiarRows, ...toyRows, ...ncrRows.flat()];
await writeFile(destination, JSON.stringify(rows, null, 2) + "\n");
console.log("Verified publicly listed offers by source and mapped category:");
console.table(rows.reduce((acc, row) => { const group = acc[row.supplier] ??= {}; group[row.category] = (group[row.category] ?? 0) + 1; return acc; }, {}));
console.log(rows.filter(row => row.photos.length > 1).length + " exact listing galleries before validation");
