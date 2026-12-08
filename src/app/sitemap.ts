import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";
import { supabasePublic } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sb = supabasePublic();
  const [categories, stores] = await Promise.all([
    sb.from("categories").select("slug"),
    sb.from("stores").select("slug").eq("status", "approved").eq("is_demo", false),
  ]);
  if (categories.error || stores.error) throw new Error("Não foi possível carregar as categorias e lojas para o sitemap.");

  const entries = [
    "/", "/categorias", "/lojas",
    ...categories.data.map(({ slug }) => `/categoria/${encodeURIComponent(slug)}`),
    ...stores.data.map(({ slug }) => `/loja/${encodeURIComponent(slug)}`),
  ];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await sb.from("products").select("slug,stores!inner(id)")
      .eq("status", "active").eq("stores.status", "approved").eq("stores.is_demo", false)
      .order("id").range(offset, offset + size - 1);
    if (error) throw new Error("Não foi possível carregar os produtos para o sitemap.");
    entries.push(...data.map(({ slug }) => `/produto/${encodeURIComponent(slug)}`));
    if (data.length < size) break;
  }
  return entries.map((path) => ({ url: siteUrl(path) }));
}
