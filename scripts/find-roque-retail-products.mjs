import { writeFile } from "node:fs/promises";

const file = process.argv[2];
if (!file) throw new Error("Indique o caminho do JSON de candidatos.");
const ncr = "https://www.ncrangola.com";
const angoshop = "https://www.angoshop.net";
const text = (value = "") => String(value).replace(/<[^>]*>/g, " ").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
async function fetchPage(url, json = false) {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return json ? response.json() : response.text();
}
const output = new Map();
const queries = [
  ["informatica", "teclado"], ["informatica", "monitor"], ["informatica", "portátil"],
  ["telemoveis", "smartphone"], ["tv-audio", "auricular"], ["electronica", "projector"],
  ["acessorios", "power bank"], ["electrodomesticos", "liquidificador"],
];
for (const [category, term] of queries) {
  try {
    const products = await fetchPage(`${ncr}/api/catalog_system/pub/products/search?_from=0&_to=9&ft=${encodeURIComponent(term)}`, true);
    for (const p of products) {
      const item = p.items?.[0];
      const offer = item?.sellers?.[0]?.commertialOffer;
      const photo = item?.images?.[0]?.imageUrl;
      if (!offer?.IsAvailable || !offer.Price || !photo || !p.link || output.has(p.link)) continue;
      output.set(p.link, { supplier: "NCR Angola", url: p.link, name: text(p.productName), cost: offer.Price, photo, category, brand: p.brand, details: text(p.description).slice(0, 320) });
      if ([...output.values()].filter((row) => row.category === category && row.supplier === "NCR Angola").length >= (category === "informatica" ? 10 : 5)) break;
    }
  } catch (error) { console.warn(error.message); }
}

for (const [category, path] of [["electrodomesticos", "/electrodomesticos-pt/"], ["casa-cozinha", "/electrodomesticos-pt/?sort_by=price&sort_order=asc"]]) {
  try {
    const catalog = await fetchPage(angoshop + path);
    const links = [...new Set([...catalog.matchAll(/<a[^>]*href="([^"]+)"[^>]*class="[^"]*product-title[^"]*"[^>]*>/gi)].map((m) => m[1]))].filter((url) => url.startsWith(angoshop + "/") && !output.has(url)).slice(0, 20);
    for (let i = 0; i < links.length; i += 4) {
      const results = await Promise.allSettled(links.slice(i, i + 4).map(async (url) => {
        const html = await fetchPage(url);
        for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
          const p = JSON.parse(m[1]);
          if (!String(p["@type"]).endsWith("Product")) continue;
          const offer = p.offers?.find((offer) => offer.priceCurrency === "AOA" && offer.price > 0 && offer.availability?.endsWith("InStock"));
          const photo = p.image?.[0];
          if (offer && photo && p.name) output.set(url, { supplier: "ANGOSHOP", url, name: text(p.name), cost: offer.price, photo, category, brand: p.brand?.name, details: text(p.description).slice(0, 320) });
        }
      }));
      for (const result of results) if (result.status === "rejected") console.warn(result.reason.message);
    }
  } catch (error) { console.warn(error.message); }
}

const rows = [...output.values()];
await writeFile(file, JSON.stringify(rows, null, 2));
console.table(rows.map(({ supplier, name, cost, category }, id) => ({ id, supplier, name, cost, category })));
