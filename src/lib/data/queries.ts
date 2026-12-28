import { supabasePublic } from "@/lib/supabase/server";
import { PRODUCT_SELECT, type Category, type Product, type Store } from "@/lib/types";
import { HOME_MERCHANDISING_KEY, parseHomeMerchandising } from "@/lib/home-merchandising";
import { CHRISTMAS_THEME_KEY, christmasThemeEnabled } from "@/lib/christmas-theme";

export async function getChristmasTheme() {
  const { data } = await supabasePublic().from("settings").select("value").eq("key", CHRISTMAS_THEME_KEY).maybeSingle();
  return christmasThemeEnabled(data?.value);
}

export async function getHomeMerchandising() {
  const { data } = await supabasePublic().from("settings").select("value").eq("key", HOME_MERCHANDISING_KEY).maybeSingle();
  return parseHomeMerchandising(data?.value);
}

export async function getCategories(): Promise<Category[]> {
  const sb = supabasePublic();
  const { data } = await sb.from("categories").select("*").order("sort");
  const categories = (data as Category[]) ?? [];
  const tabacaria = categories.find((category) => category.slug === "tabacaria");
  if (!tabacaria || tabacaria.image_url) return categories;
  const { data: products } = await sb.from("products").select("images,stores!inner(id)")
    .eq("category_id", tabacaria.id).eq("status", "active").eq("stores.status", "approved")
    .eq("stores.slug", "muralha-de-mortalhas").not("images", "eq", "{}").order("rank_score", { ascending: false }).limit(1);
  const cover = products?.[0]?.images?.[0];
  return cover ? categories.map((category) => category === tabacaria ? { ...category, image_url: cover } : category) : categories;
}

export async function getStores(): Promise<Store[]> {
  const { data } = await supabasePublic().from("stores").select("*").eq("status", "approved").order("is_official", { ascending: false }).order("rating", { ascending: false });
  return (data as Store[]) ?? [];
}

/** Tipos de loja de serviço: ficam fora dos feeds gerais (a Comida tem destaque próprio na página inicial). */
export const SERVICE_TYPES = ["comida", "supermercado", "farmacia", "servicos"];

type Opts = { q?: string; category?: string; store?: string; storeSlug?: string; sort?: string; deals?: boolean; featured?: boolean; sponsored?: boolean; min?: number; max?: number; page?: number; limit?: number; audience?: string; storeType?: string; noServices?: boolean };

export async function getProducts(o: Opts = {}): Promise<{ products: Product[]; total: number }> {
  const limit = o.limit ?? 20;
  const page = Math.max(1, o.page ?? 1);
  // Feed predefinido (sem pesquisa nem ordenação explícita): baratos primeiro mas variados,
  // intercalando categorias via RPC products_feed_ids.
  if (!o.q && !o.sort) {
    const { data: idsRows, error } = await supabasePublic().rpc("products_feed_ids", {
      p_category: o.category ?? null,
      p_store: o.store ?? null,
      p_store_slug: o.storeSlug ?? null,
      p_deals: o.deals ?? false,
      p_featured: o.featured ?? false,
      p_sponsored: o.sponsored ?? false,
      p_audience: o.audience ?? null,
      p_store_type: o.storeType ?? null,
      p_no_services: o.noServices ?? false,
      p_min: o.min ?? null,
      p_max: o.max ?? null,
      p_limit: limit,
      p_offset: (page - 1) * limit,
    });
    if (!error && idsRows) {
      const rows = idsRows as { id: string; pos: number; total: number }[];
      const ids = rows.map((r) => r.id);
      const total = rows[0]?.total ?? 0;
      if (!ids.length) return { products: [], total };
      const { data } = await supabasePublic().from("products").select(PRODUCT_SELECT).in("id", ids).eq("status", "active").eq("stores.status", "approved");
      const byId = new Map(((data as Product[]) ?? []).map((p) => [p.id, p]));
      const products = ids.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
      return { products, total };
    }
    // Se o RPC falhar, cai no caminho clássico abaixo.
  }
  let q = supabasePublic().from("products").select(PRODUCT_SELECT, { count: "exact" }).eq("status", "active").eq("stores.status", "approved");
  if (o.q) {
    const raw = o.q.replace(/[,%()\"]/g, " ");
    const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "");
    const words = raw.split(/\s+/).filter((w) => w.length >= 2).slice(0, 6);
    const conds: string[] = [];
    for (const w of words) {
      conds.push(`name.ilike.%${w}%,brand.ilike.%${w}%`);
      if (w.length >= 4) conds.push(`description.ilike.%${w}%`);
      const f = fold(w);
      if (f !== w) conds.push(`name.ilike.%${f}%,brand.ilike.%${f}%`);
    }
    if (conds.length) q = q.or(conds.join(","));
  }
  if (o.category) q = q.eq("category_id", o.category);
  if (o.store) q = q.eq("store_id", o.store);
  if (o.storeSlug) q = q.eq("stores.slug", o.storeSlug);
  if (o.deals) q = q.not("compare_at_price", "is", null);
  if (o.featured) q = q.eq("featured", true);
  if (o.sponsored) q = q.eq("sponsored", true);
  if (o.audience) q = q.eq("audience", o.audience);
  if (o.storeType) q = q.eq("stores.store_type", o.storeType);
  if (o.noServices) q = q.not("stores.store_type", "in", `(${SERVICE_TYPES.join(",")})`);
  if (o.min) q = q.gte("price", o.min);
  if (o.max) q = q.lte("price", o.max);
  // Produtos carregados pela administração aparecem sempre primeiro.
  q = q.order("admin_pinned_at", { ascending: false, nullsFirst: false });
  switch (o.sort) {
    case "preco_asc": q = q.order("price"); break;
    case "preco_desc": q = q.order("price", { ascending: false }); break;
    case "novos": q = q.order("created_at", { ascending: false }); break;
    case "avaliacao": q = q.order("rank_score", { ascending: false }); break;
    case "vendidos": q = q.order("sold_count", { ascending: false }); break;
    // Predefinição em todas as listagens: mais baratos primeiro.
    default: q = q.order("price").order("rank_score", { ascending: false });
  }
  const { data, count } = await q.range((page - 1) * limit, page * limit - 1);
  return { products: (data as Product[]) ?? [], total: count ?? 0 };
}

export async function getProduct(slug: string): Promise<Product | null> {
  const { data } = await supabasePublic().from("products").select(PRODUCT_SELECT).eq("slug", slug).eq("status", "active").eq("stores.status", "approved").maybeSingle();
  return data as Product | null;
}

export async function getRoqueStockOffers(): Promise<Product[]> {
  const { data } = await supabasePublic().from("products").select(PRODUCT_SELECT)
    .eq("status", "active").eq("stores.slug", "roque-santeiro-express")
    .eq("stores.is_official", true).eq("stores.status", "approved")
    .like("slug", "roque-stock-%").not("admin_pinned_at", "is", null)
    .order("price").order("slug");
  return ((data as Product[]) ?? []).filter(p => p.variants?.length
    ? p.variants.some(v => (v.stock ?? p.stock) > 0)
    : p.stock > 0);
}

export type ProductEngagement = { views: number; clicks: number; carts: number; wishlists: number };
export async function getProductEngagement(productId: string): Promise<ProductEngagement> {
  const { data } = await supabasePublic().rpc("product_engagement", { p_product: productId });
  return (data as ProductEngagement) ?? { views: 0, clicks: 0, carts: 0, wishlists: 0 };
}

export async function getStore(slug: string): Promise<Store | null> {
  const { data } = await supabasePublic().from("stores").select("*").eq("slug", slug).eq("status", "approved").maybeSingle();
  return data as Store | null;
}

export type StoreShowcase = Record<string, { count: number; sold: number; images: string[] }>;
export async function getStoreShowcase(): Promise<StoreShowcase> {
  const { data } = await supabasePublic().from("products").select("store_id,images,sold_count").eq("status", "active").order("sold_count", { ascending: false }).limit(1000);
  const out: StoreShowcase = {};
  for (const p of (data as { store_id: string; images: string[]; sold_count: number }[]) ?? []) {
    const s = (out[p.store_id] ??= { count: 0, sold: 0, images: [] });
    s.count++; s.sold += p.sold_count ?? 0;
    if (s.images.length < 3 && p.images?.[0]) s.images.push(p.images[0]);
  }
  return out;
}
