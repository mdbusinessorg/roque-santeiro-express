import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { cache } from "react";
import Link from "@/components/ui/native-link";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductGrid } from "@/components/store/product-card";
import { getPublicShoppingCatalogue } from "@/lib/data/shopping-catalogue";
import { mixByPrice } from "@/lib/data/mix";
import { isOnRequest } from "@/lib/product-availability";
import { breadcrumb, pageMetadata, siteUrl } from "@/lib/seo";
import { resolveShoppingGuide, shoppingGuideProducts, shoppingGuides } from "@/lib/shopping-guides";
import { kz } from "@/lib/utils";

type Props = { params: Promise<{ hub: string; topic?: string[] }> };

export const revalidate = 300;

export function generateStaticParams() {
  return shoppingGuides.flatMap((hub) => [
    { hub: hub.slug, topic: [] },
    ...hub.topics.map((topic) => ({ hub: hub.slug, topic: [topic.slug] })),
  ]);
}

const getDestination = cache(async (slug: string, topicKey: string) => {
  const destination = resolveShoppingGuide(slug, topicKey ? topicKey.split("/") : []);
  if (!destination) notFound();
  const products = shoppingGuideProducts(destination, await getPublicShoppingCatalogue());
  return { ...destination, products: mixByPrice(products) };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { hub, topic } = await params;
  const { guide, path, products } = await getDestination(hub, topic?.join("/") ?? "");
  return {
    ...pageMetadata(`Comprar ${guide.query} em Angola — preços e entrega`, `${guide.intro} Consulte preços em Kz e as opções de entrega em Luanda e noutras províncias.`, path),
    robots: { index: products.length > 0, follow: true },
  };
}

export default async function ShoppingGuidePage({ params }: Props) {
  const { hub: slug, topic: segments } = await params;
  const { hub, topic, guide, path, products } = await getDestination(slug, segments?.join("/") ?? "");
  const crumbs = [{ name: hub.label, path: `/${hub.slug}` }, ...(topic ? [{ name: topic.label, path }] : [])];
  const links = hub.topics.filter((entry) => entry !== topic);
  const faqs = [
    guide.faq,
    [`Como confirmo a entrega de ${guide.query}?`, "Na ficha, consulte a disponibilidade e o prazo indicado. Antes de confirmar a compra, indique a sua localização no checkout para ver as opções de entrega e os portes aplicáveis."],
  ];

  return (
    <div className="space-y-7 pb-6 pt-5 sm:space-y-9">
      <JsonLd data={breadcrumb(crumbs)} />
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map(([question, answer]) => ({
          "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      }} />
      {products.length > 0 && <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "ItemList",
        itemListElement: products.map((product, index) => {
          const url = siteUrl(`/produto/${encodeURIComponent(product.slug)}`);
          return {
            "@type": "ListItem", position: index + 1, url,
            item: {
              "@type": "Product", "@id": `${url}#product`, name: product.name, url,
              image: product.images?.filter(Boolean).map((image) => siteUrl(image)),
              offers: {
                "@type": "Offer", url, price: product.price, priceCurrency: "AOA",
                availability: `https://schema.org/${product.stock > 0 ? "InStock" : isOnRequest(product) ? "BackOrder" : "OutOfStock"}`,
              },
            },
          };
        }),
      }} />}
      <nav aria-label="Localização" className="flex flex-wrap gap-2 text-sm text-ink/65">
        <Link href="/" className="hover:underline">Início</Link>
        {crumbs.map((crumb) => (
          <span key={crumb.path} className="flex gap-2">
            <span aria-hidden>/</span>
            {crumb.path === path ? <span aria-current="page" className="font-bold text-ink">{crumb.name}</span> : <Link href={crumb.path} className="hover:underline">{crumb.name}</Link>}
          </span>
        ))}
      </nav>
      <header className="rounded-3xl border border-stone-200 bg-stone-50 px-5 py-6 sm:px-9 sm:py-9">
        <p className="text-xs font-bold uppercase tracking-widest text-stone-600">Guia de compras · Angola</p>
        <h1 className="mt-2 max-w-3xl text-balance text-3xl font-black tracking-tight sm:text-5xl">Comprar {guide.query} em Angola</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700 sm:text-base">{guide.intro}</p>
        {!topic && <nav aria-label="Comprar por tema" className="mt-5 flex flex-wrap gap-2">
          {links.map((entry) => <Link key={entry.slug} href={`/${hub.slug}/${entry.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-sm font-bold hover:border-stone-700">{entry.label}<ArrowUpRight aria-hidden className="size-3.5" /></Link>)}
        </nav>}
      </header>
      <section aria-labelledby="catalogue-heading">
        <h2 id="catalogue-heading" className="text-xl font-extrabold sm:text-2xl">Produtos e preços</h2>
        {products.length > 0 ? <>
          <p className="mb-3 mt-1 text-sm text-ink/70">{products.length} {products.length === 1 ? "artigo publicado" : "artigos publicados"} · {products.length === 1 ? "Preço:" : "Preços desde"} {kz(Math.min(...products.map((product) => product.price)))}</p>
          <ProductGrid products={products} />
        </> : <div className="card mt-3 p-5 text-sm">
          <p>Ainda não temos artigos publicados para este tema.</p>
          <Link href={topic ? `/${hub.slug}` : "/categorias"} className="mt-2 inline-block font-bold underline">{topic ? `Explorar ${hub.label}` : "Explorar outras categorias"}</Link>
        </div>}
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold"><BookOpen aria-hidden className="size-5" /> Como escolher</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/75">{guide.tip}</p>
        </section>
        <section className="card space-y-3 p-5">
          <h2 className="text-lg font-bold">Perguntas frequentes</h2>
          {faqs.map(([question, answer]) => <details key={question} className="border-t border-stone-200 pt-2 text-sm">
            <summary className="cursor-pointer py-1 font-semibold">{question}</summary>
            <p className="py-2 leading-relaxed text-ink/75">{answer}</p>
          </details>)}
        </section>
      </div>
      <nav aria-label="Guias relacionados" className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold underline underline-offset-4">
        {topic ? links.map((entry) => <Link key={entry.slug} href={`/${hub.slug}/${entry.slug}`}>{entry.label}</Link>) :
          shoppingGuides.filter((entry) => entry !== hub).map((entry) => <Link key={entry.slug} href={`/${entry.slug}`}>{entry.label}</Link>)}
      </nav>
    </div>
  );
}
