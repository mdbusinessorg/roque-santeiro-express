import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";
import { supabasePublic } from "@/lib/supabase/server";
import { getPublicShoppingCatalogue } from "@/lib/data/shopping-catalogue";
import { resolveShoppingGuide, shoppingGuideProducts, shoppingGuides } from "@/lib/shopping-guides";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sb = supabasePublic();
  const [categories, stores, catalogue] = await Promise.all([
    sb.from("categories").select("slug"),
    sb.from("stores").select("slug").eq("status", "approved").eq("is_demo", false),
    getPublicShoppingCatalogue(),
  ]);
  if (categories.error || stores.error) throw new Error("Não foi possível carregar as categorias e lojas para o sitemap.");

  const entries = [
    "/", "/categorias", "/lojas",
    ...categories.data.map(({ slug }) => `/categoria/${encodeURIComponent(slug)}`),
    ...stores.data.map(({ slug }) => `/loja/${encodeURIComponent(slug)}`),
    ...shoppingGuides.flatMap((hub) => [[], ...hub.topics.map((topic) => [topic.slug])].flatMap((segments) => {
      const destination = resolveShoppingGuide(hub.slug, segments);
      return destination && shoppingGuideProducts(destination, catalogue).length ? [destination.path] : [];
    })),
  ];
  const products = catalogue.map(({ slug, created_at }) => ({ url: siteUrl(`/produto/${encodeURIComponent(slug)}`), lastModified: created_at, changeFrequency: "weekly" as const, priority: 0.8 }));
  return [...entries.map((path) => ({ url: siteUrl(path), changeFrequency: "daily" as const, priority: path === "/" ? 1 : 0.9 })), ...products];
}
