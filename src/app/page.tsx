import { RecoRail } from "@/components/recs/reco-rail";
import { ArrowRight, ShieldCheck, Store, Truck, Zap } from "lucide-react";
import { getCategories, getChristmasTheme, getHomeMerchandising, getProduct, getProducts } from "@/lib/data/queries";
import { ProductCard, ProductGrid, Section } from "@/components/store/product-card";
import { CategoryStrip, Hero, HomeHighlights, QuadCards, TrustMarquee } from "@/components/store/home-blocks";
import Link from "@/components/ui/native-link";
import { RevealGrid } from "@/components/store/reveal-grid";
import { mixByPrice } from "@/lib/data/mix";
import { RecentlyViewed } from "@/components/store/recently-viewed";
import { FlexCarousel } from "@/components/effects/flex-carousel";
import { SnapShowcase } from "@/components/effects/snap-showcase";
import { kz } from "@/lib/utils";
import type { Product } from "@/lib/types";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata, siteDescription, siteUrl } from "@/lib/seo";
import { CLASSIC_HERO_CARD_SLUGS, heroProductSlug } from "@/lib/home-merchandising";
import { BRAND_ALTERNATE_NAMES } from "@/lib/brand-search";
import { isOnRequest } from "@/lib/product-availability";
import { ShoppingGuideLinks } from "@/components/store/shopping-guide-links";
import { InfiniteCatalog } from "@/components/store/infinite-catalog";

export const revalidate = 60;
export const metadata = pageMetadata("Roque Santeiro Express — Compras online em Angola", siteDescription, "/", "/logo.png");
metadata.title = { absolute: "Roque Santeiro Express — Compras online em Angola" };

const available = (p: Product) => p.stock > 0 || isOnRequest(p);
const mixAvailableFirst = (products: Product[]) => [...mixByPrice(products.filter(available)), ...mixByPrice(products.filter((p) => !available(p)))];

export default async function Home() {
  const [allCats, all, deals, fresh, featured, promoted, merchandising, christmas] = await Promise.all([
    getCategories(),
    getProducts({ limit: 160, noServices: true }),
    getProducts({ deals: true, limit: 12, noServices: true }),
    getProducts({ sort: "novos", limit: 8, noServices: true }),
    getProducts({ featured: true, limit: 14, noServices: true }),
    getProducts({ sponsored: true, limit: 10, noServices: true }),
    getHomeMerchandising(),
    getChristmasTheme(),
  ]);
  const [audio, arrival, ...bannerProducts] = await Promise.all([
    getProduct(CLASSIC_HERO_CARD_SLUGS.audio),
    getProduct(CLASSIC_HERO_CARD_SLUGS.arrival),
    ...merchandising.hero.map((banner) => {
      const slug = heroProductSlug(banner);
      return slug ? getProduct(slug) : null;
    }),
  ]);
  // Farmácia, supermercado e comida ficam fora dos feeds gerais; a comida vive nas lojas e categorias próprias.
  const cats = allCats.filter((c) => !["farmacia", "supermercado"].includes(c.slug));
  const partnerSlugs = new Set(["gilberto-aqui-tem", "muralha-de-mortalhas"]);
  const first = (arr: Product[]) => [...arr].sort((a, b) => Number(partnerSlugs.has(b.stores?.slug ?? "")) - Number(partnerSlugs.has(a.stores?.slug ?? "")));
  const allProducts = first(all.products);
  const dealProducts = first(deals.products);
  const freshProducts = first(fresh.products);
  const featuredProducts = mixByPrice(featured.products);
  const promotedProducts = first(promoted.products).filter((x) => x.stock > 0);
  const gadgetSlugs = ["telemoveis", "informatica", "tv-audio", "electronica", "acessorios"];
  const isGadget = (p: Product) => gadgetSlugs.includes(p.categories?.slug ?? "");
  const gadgets = mixAvailableFirst(all.products.filter(isGadget).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)));
  const mixed = mixAvailableFirst(allProducts);
  const toysCategory = allCats.find((c) => c.slug === "brinquedos");
  const toys = christmas && toysCategory ? (await getProducts({ category: toysCategory.id, limit: 100 })).products : [];
  const gifts = christmas ? mixByPrice([...toys.filter((p) => available(p) && p.images?.[0]), ...mixed.filter((p) =>
    ["beleza", "moda", "tv-audio", "acessorios", "casa-cozinha"].includes(p.categories?.slug ?? "") && available(p) && p.images?.[0]
  )]).slice(0, 8) : [];

  return (
    <div className="pt-3">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "@id": siteUrl("/#organization"), name: "Roque Santeiro Express", alternateName: BRAND_ALTERNATE_NAMES, url: siteUrl("/"), logo: siteUrl("/logo.png") },
          { "@type": "WebSite", name: "Roque Santeiro Express", alternateName: BRAND_ALTERNATE_NAMES, url: siteUrl("/"), inLanguage: "pt-AO", publisher: { "@id": siteUrl("/#organization") }, potentialAction: {
            "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: siteUrl("/pesquisa") + "?q={search_term_string}" }, "query-input": "required name=search_term_string",
          } },
        ],
      }} />
      <Hero featured={featuredProducts} all={allProducts} deals={dealProducts} fresh={freshProducts} cats={cats} custom={merchandising.hero} bannerProducts={bannerProducts} classic={{ audio, arrival }} />
      <TrustMarquee />
      {gadgets.length >= 4 && (
        <Section title="Gadgets e tecnologia" subtitle="Telemóveis, áudio, power banks e acessórios" href="/categoria/informatica">
          <div className="no-scrollbar -mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1">
            {gadgets.slice(0, 14).map((p) => <ProductCard key={p.id} p={p} compact className="w-[44%] shrink-0 snap-start sm:w-52" />)}
          </div>
        </Section>
      )}
      <CategoryStrip cats={[...cats].sort((a, b) => Number(gadgetSlugs.includes(b.slug)) - Number(gadgetSlugs.includes(a.slug)))} />
      {gifts.length > 0 && (
        <Section title={<span className="border-l-2 border-red-700 pl-2">Presentes de Natal</span>} href={toys.length ? "/brinquedos" : "/pesquisa"}>
          <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1">
            {gifts.map((p) => <ProductCard key={p.id} p={p} compact className="w-[44%] shrink-0 snap-start sm:w-48" />)}
          </div>
        </Section>
      )}
      <ShoppingGuideLinks />
      <Section title="Em destaque" href="/pesquisa">
        <HomeHighlights banners={merchandising.highlights.length ? merchandising.highlights : mixed.filter((p) => p.stock > 0 && p.images?.[0]).slice(0, 3).map((p) => ({
          id: p.id, title: p.name, subtitle: kz(p.price), image: p.images[0], alt: p.name, href: `/produto/${p.slug}`, cta: "Ver produto",
        }))} />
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

      <Section title="Explorar tudo" subtitle="Do mais barato ao mais caro — desce para ver mais" href="/pesquisa">
        <InfiniteCatalog initial={all.products.slice(0, 20)} total={all.total} query={{ semServicos: "1" }} />
      </Section>

      <section aria-labelledby="seller-heading" className="mt-8 overflow-hidden rounded-[1.4rem] bg-neutral-950 p-5 text-white sm:p-8 lg:p-10">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center lg:gap-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Para vendedores</p>
            <h2 id="seller-heading" className="mt-2 max-w-[20ch] text-balance text-3xl font-black leading-tight tracking-tight sm:text-4xl">Leve os seus produtos a toda Angola.</h2>
            <p className="mt-3 max-w-[50ch] text-sm leading-relaxed text-white/80 sm:text-base">Ganhe uma montra online no Roque Santeiro Express. A nossa equipa ajuda a gerir os produtos, o stock e as encomendas.</p>
            <Link href="/vender" className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-300 px-5 text-center text-sm font-bold text-neutral-950 transition-colors hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 sm:w-auto">
              Abrir a minha loja grátis <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          </div>
          <ul className="grid gap-3 border-t border-white/20 pt-4 text-sm font-medium lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <li className="flex items-center gap-3"><Store aria-hidden="true" className="size-5 shrink-0 text-amber-300" /> <span>Sem custo de abertura. Só paga comissão quando vende.</span></li>
            <li className="flex items-center gap-3"><Truck aria-hidden="true" className="size-5 shrink-0 text-amber-300" /> <span>Entregas em todas as províncias.</span></li>
            <li className="flex items-center gap-3"><ShieldCheck aria-hidden="true" className="size-5 shrink-0 text-amber-300" /> <span>Pagamentos verificados pela nossa equipa antes do envio.</span></li>
          </ul>
        </div>
      </section>
    </div>
  );
}
