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
  return cat ? pageMetadata(`Comprar ${cat.name} online em Angola`, `${cat.name} ao melhor preço em Angola. Compre online no Roque Santeiro Express com envio grátis em Luanda e entrega em todas as províncias.`, `/categoria/${cat.slug}`, cat.image_url) : {};
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<CatalogParams> }) {
  const { slug } = await params;
  const cat = (await getCategories()).find((c) => c.slug === slug);
  if (!cat) notFound();
  return (
    <div className="pt-5">
      <JsonLd data={breadcrumb([{ name: "Categorias", path: "/categorias" }, { name: cat.name, path: `/categoria/${cat.slug}` }])} />
      {cat.slug === "tabacaria" && cat.image_url ? (
        <header className="card mb-4 flex items-center gap-4 overflow-hidden px-4 py-3 sm:gap-6 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cat.image_url} alt="Produto da categoria Tabacaria" className="h-24 w-24 shrink-0 rounded-xl bg-mist object-contain sm:h-36 sm:w-36" />
          <h1 className="text-xl font-extrabold tracking-tight sm:text-3xl">{cat.name}</h1>
        </header>
      ) : <h1 className="mb-3 px-1 text-2xl font-extrabold tracking-tight"><SlideUpText>{cat.name}</SlideUpText></h1>}
      <Catalog base={`/categoria/${slug}`} sp={await searchParams} category={cat.id} />
    </div>
  );
}
