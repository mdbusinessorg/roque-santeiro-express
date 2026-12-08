import { RecoRail } from "@/components/recs/reco-rail";
import { ArrowRight, CalendarDays, Zap } from "lucide-react";
import Link from "@/components/ui/native-link";
import { getCategories, getHomeMerchandising, getProducts } from "@/lib/data/queries";
import { ProductCard, ProductGrid, Section } from "@/components/store/product-card";
import { CategoryStrip, Hero, HomeHighlights, QuadCards, TrustMarquee } from "@/components/store/home-blocks";
import { FlowButton } from "@/components/effects/flow-button";
import { WordsStagger } from "@/components/effects/words-stagger";
import { ArcSpotlight } from "@/components/store/arc-spotlight";
import { RevealGrid } from "@/components/store/reveal-grid";
import { UniverseEntry } from "@/components/universe/entry";
import { mixByStore } from "@/lib/data/mix";
import { RecentlyViewed } from "@/components/store/recently-viewed";
import { Newsletter } from "@/components/store/newsletter";
import { FlexCarousel } from "@/components/effects/flex-carousel";
import { SnapShowcase } from "@/components/effects/snap-showcase";
import { kz } from "@/lib/utils";
import type { Product } from "@/lib/types";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata, siteDescription, siteUrl } from "@/lib/seo";

export const revalidate = 60;
export const metadata = pageMetadata("Roque Santeiro Express — mercado digital de Angola", siteDescription, "/", "/logo.png");
metadata.title = { absolute: "Roque Santeiro Express — mercado digital de Angola" };

export default async function Home() {
  const [allCats, all, deals, fresh, featured, promoted, merchandising] = await Promise.all([
    getCategories(),
    getProducts({ limit: 80, noServices: true }),
    getProducts({ deals: true, limit: 12, noServices: true }),
    getProducts({ sort: "novos", limit: 8, noServices: true }),
    getProducts({ featured: true, limit: 14, noServices: true }),
    getProducts({ sponsored: true, limit: 10, noServices: true }),
    getHomeMerchandising(),
  ]);
  // Farmácia, supermercado e comida ficam fora dos feeds gerais; a comida vive nas lojas e categorias próprias.
  const cats = allCats.filter((c) => !["farmacia", "supermercado"].includes(c.slug));
  const partnerSlugs = new Set(["gilberto-aqui-tem", "muralha-de-mortalhas"]);
  const first = (arr: Product[]) => [...arr].sort((a, b) => Number(partnerSlugs.has(b.stores?.slug ?? "")) - Number(partnerSlugs.has(a.stores?.slug ?? "")));
  const allProducts = first(all.products);
  const dealProducts = first(deals.products);
  const freshProducts = first(fresh.products);
  const featuredProducts = first(featured.products);
  const promotedProducts = first(promoted.products).filter((x) => x.stock > 0);
  const mixed = mixByStore(allProducts);

  return (
    <div className="pt-3">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "@id": siteUrl("/#organization"), name: "Roque Santeiro Express", url: siteUrl("/"), logo: siteUrl("/logo.png") },
          { "@type": "WebSite", name: "Roque Santeiro Express", url: siteUrl("/"), inLanguage: "pt-AO", publisher: { "@id": siteUrl("/#organization") }, potentialAction: {
            "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: siteUrl("/pesquisa") + "?q={search_term_string}" }, "query-input": "required name=search_term_string",
          } },
        ],
      }} />
      <Hero featured={featuredProducts} all={allProducts} deals={dealProducts} fresh={freshProducts} cats={cats} custom={merchandising.hero} />
      <Link href="/servicos" className="group card mt-3 flex items-center gap-3 border-brand-200 bg-brand-50/40 p-3 transition hover:border-brand-600 sm:gap-4 sm:px-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold/20 text-brand-900"><CalendarDays className="size-5" aria-hidden="true" /></span>
        <span className="flex-1">
          <span className="block font-extrabold text-ink">Serviços e marcações</span>
          <span className="block text-sm text-ink/70">Explore os serviços da Roque e agende o seu horário.</span>
        </span>
        <ArrowRight className="size-5 shrink-0 text-brand-900 transition-transform group-hover:translate-x-1" aria-hidden="true" />
      </Link>
      <TrustMarquee />
      <CategoryStrip cats={cats} />
      <UniverseEntry />
      <Section title="Em destaque" subtitle={merchandising.highlights.length ? undefined : "Deslize para ver mais"} href="/pesquisa">
        {merchandising.highlights.length ? <HomeHighlights banners={merchandising.highlights} /> : <ArcSpotlight products={mixed.filter((p) => p.stock > 0)} />}
      </Section>
      <Section title="Para si" subtitle="Produtos de várias lojas, misturados" href="/pesquisa">
        <RevealGrid products={mixed.slice(0, 20)} />
      </Section>
      <QuadCards products={allProducts} />

      <Section title={<span className="flex items-center gap-2"><Zap className="h-5 w-5 fill-brand-600 text-brand-600" />Ofertas relâmpago</span>} subtitle="Descontos reais por tempo limitado" href="/pesquisa?ofertas=1">
        <div className="no-scrollbar -mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1">
          {dealProducts.map((p) => <ProductCard key={p.id} p={p} compact className="w-[42%] shrink-0 snap-start sm:w-48" />)}
        </div>
      </Section>

      {featuredProducts.length >= 3 && (
        <Section title="Escolhas da semana" subtitle="Toque para ver em destaque" href="/pesquisa">
          <div className="md:hidden"><SnapShowcase items={featuredProducts.filter((p) => p.images?.[0]).slice(0, 5).map((p) => ({ src: p.images[0], alt: p.name, title: p.name, subtitle: kz(p.price), href: `/produto/${p.slug}` }))} /></div>
          <div className="hidden md:block"><FlexCarousel items={featuredProducts.filter((p) => p.images?.[0]).slice(0, 5).map((p) => ({ src: p.images[0], alt: p.name, title: p.name, subtitle: kz(p.price), href: `/produto/${p.slug}` }))} height={300} /></div>
        </Section>
      )}


      <Section title="Produtos em destaque" href="/pesquisa"><ProductGrid products={featuredProducts} /></Section>
      {allProducts.some((x) => x.sold_count > 0) && <Section title="Mais vendidos" href="/pesquisa?ordem=vendidos"><ProductGrid products={[...allProducts].filter((x) => x.sold_count > 0).sort((a, b) => b.sold_count - a.sold_count).slice(0, 10)} /></Section>}
      <Section title="Novidades" href="/pesquisa?ordem=novos"><ProductGrid products={freshProducts} /></Section>
      {promotedProducts.length > 0 && <Section title="Produtos promovidos" subtitle="Lojas que destacam os seus produtos" href="/pesquisa"><ProductGrid products={promotedProducts} /></Section>}
      <RecentlyViewed />
      <RecoRail kind="for_you" title="Recomendados para si" subtitle="Com base no que vê e compra" />
      <RecoRail kind="popular_week" title="Populares esta semana" subtitle="Mais procurados nos últimos 7 dias" />
      <RecoRail kind="top_rated" title="Mais bem avaliados" subtitle="Ranking por avaliações verificadas" href="/pesquisa?ordem=avaliacao" />

      <section className="card mt-8 overflow-hidden p-6 sm:p-10">
        <WordsStagger className="text-[22px] font-bold leading-snug tracking-tight text-ink sm:text-3xl">
          Tem uma loja? Venda para toda Angola no Roque Santeiro Express. Abra a sua loja grátis, publique produtos e receba as suas vendas.
        </WordsStagger>
        <div className="mt-5"><FlowButton href="/vender">Tornar-se vendedor</FlowButton></div>
      </section>
      <Newsletter />
    </div>
  );
}
