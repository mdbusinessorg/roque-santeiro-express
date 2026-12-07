import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCategories } from "@/lib/data/queries";
import { Catalog, type CatalogParams } from "@/components/store/catalog";
import { SlideUpText } from "@/components/effects/slide-up-text";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumb, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const cat = (await getCategories()).find((c) => c.slug === slug);
  return cat ? pageMetadata(cat.name, `Explore produtos de ${cat.name} de lojas angolanas no Roque Santeiro Express.`, `/categoria/${cat.slug}`, cat.image_url) : {};
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<CatalogParams> }) {
  const { slug } = await params;
  const cat = (await getCategories()).find((c) => c.slug === slug);
  if (!cat) notFound();
  return (
    <div className="pt-5">
      <JsonLd data={breadcrumb([{ name: "Categorias", path: "/categorias" }, { name: cat.name, path: `/categoria/${cat.slug}` }])} />
      <h1 className="mb-3 px-1 text-2xl font-extrabold tracking-tight"><SlideUpText>{cat.name}</SlideUpText></h1>
      <Catalog base={`/categoria/${slug}`} sp={await searchParams} category={cat.id} />
    </div>
  );
}
