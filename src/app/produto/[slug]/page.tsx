import Link from "@/components/ui/native-link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BadgeCheck, Eye, MapPin, MessageCircle, MousePointerClick, RotateCcw, ShieldCheck, Star, Truck, Mic } from "lucide-react";
import { getProduct, getProductEngagement, getStore } from "@/lib/data/queries";
import { DELIVERY, discountPct, kz } from "@/lib/utils";
import { Gallery } from "@/components/store/gallery";
import { ProductActions } from "@/components/store/product-actions";
import { StoreAvatar } from "@/components/store/store-avatar";
import { StoreChat } from "@/components/store/store-chat";
import { TrackView } from "@/components/store/recently-viewed";
import { LeadLink, TrackEvent } from "@/components/tracking/track-event";
import { ProductReviews } from "@/components/reviews/product-reviews";
import { RecoRail } from "@/components/recs/reco-rail";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumb, pageMetadata, siteUrl } from "@/lib/seo";
import { isOnRequest } from "@/lib/product-availability";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return {};
  return {
    ...pageMetadata(
      `Comprar ${p.name} em Angola`,
      `${p.name} por ${kz(p.price)}. ${(p.description?.trim() || "").replace(/\s+/g, " ").slice(0, 110)} Compre online com envio grátis em Luanda e entrega em todas as províncias.`.replace(/\s+/g, " "),
      `/produto/${p.slug}`, p.images[0]),
    ...(p.stores?.is_demo ? { robots: { index: false } } : {}),
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p || !p.stores) notFound();
  const store = await getStore(p.stores.slug);
  if (!store) notFound();
  const off = discountPct(Number(p.price), p.compare_at_price ? Number(p.compare_at_price) : null);
  const specs = Object.entries(p.specs ?? {}).filter(([key, value]) => key !== "Disponibilidade" || value !== "Sob encomenda");
  const engagement = await getProductEngagement(p.id);
  const path = `/produto/${p.slug}`;
  const onRequest = isOnRequest(p);

  return (
    <div className="pt-3">
      {!store.is_demo && <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Product",
        name: p.name,
        url: siteUrl(path),
        image: p.images.map(siteUrl),
        description: p.description || undefined,
        sku: p.sku || undefined,
        category: p.categories?.name || undefined,
        brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
        offers: {
          "@type": "Offer",
          url: siteUrl(path),
          price: Number(p.price),
          priceCurrency: "AOA",
          itemCondition: "https://schema.org/NewCondition",
          areaServed: { "@type": "Country", name: "Angola" },
          availability: p.stock > 0 ? "https://schema.org/InStock" : onRequest ? "https://schema.org/BackOrder" : "https://schema.org/OutOfStock",
          seller: { "@type": "Organization", name: store.name, url: siteUrl(`/loja/${store.slug}`) },
        },
      }} />}
      <JsonLd data={breadcrumb([
        ...(p.categories ? [{ name: p.categories.name, path: `/categoria/${p.categories.slug}` }] : []),
        { name: p.name, path },
      ])} />
      <TrackView slug={p.slug} name={p.name} image={p.images[0]} price={Number(p.price)} />
      <TrackEvent name="ViewContent" data={{ content_ids: [p.id], content_type: "product", content_name: p.name, content_category: p.categories?.name, value: Number(p.price), currency: "AOA" }} productId={p.id} categoryId={p.category_id} kind="view" />
      <nav className="no-scrollbar mb-3 flex gap-1 overflow-x-auto whitespace-nowrap px-1 text-xs text-ink/55">
        <Link href="/">Início</Link><span>/</span>
        {p.categories && <><Link href={`/categoria/${p.categories.slug}`}>{p.categories.name}</Link><span>/</span></>}
        <span className="truncate text-ink/80">{p.name}</span>
      </nav>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1.1fr_1fr_0.8fr]">
        <Gallery images={p.images} name={p.name} />
        <div className="space-y-4">
          <div className="card p-4">
            {p.brand && <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">{p.brand}</p>}
            <h1 className="mt-1 text-[20px] font-bold leading-snug tracking-tight sm:text-2xl">{p.name}</h1>
            {p.rating_count > 0 && (
              <p className="mt-2 flex items-center gap-1 text-sm text-ink/60">
                {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`h-4 w-4 ${n <= Math.round(p.rating) ? "fill-amber-400 text-amber-400" : "text-ink/20"}`} />)}
                <a href="#avaliacoes" className="ml-1 hover:text-brand-600">{Number(p.rating).toFixed(1)} · {p.rating_count} avaliações{p.sold_count > 0 && ` · ${p.sold_count} vendidos`}</a>
              </p>
            )}
            <div className="mt-3 flex items-end gap-2">
              <span className="text-[28px] font-extrabold tracking-tight text-brand-800">{kz(p.price)}</span>
              {off > 0 && <><span className="pb-1 text-sm text-ink/45 line-through">{kz(p.compare_at_price)}</span><span className="brand-gradient mb-1.5 rounded-full px-2 py-0.5 text-xs font-bold text-white">-{off}%</span></>}
            </div>
            {p.sku && <p className="mt-1 text-xs text-ink/45">SKU: {p.sku}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink/50">
              <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{engagement.views} visualizações</span>
              <span className="inline-flex items-center gap-1"><MousePointerClick className="h-3.5 w-3.5" />{engagement.clicks} cliques</span>
            </p>
            <div className="mt-4">
              <ProductActions item={{ product_id: p.id, slug: p.slug, name: p.name, image: p.images[0], price: Number(p.price), compare_at_price: p.compare_at_price, store_id: store.id, store_name: store.name, store_slug: store.slug, stock: p.stock, supplierFulfilled: onRequest }} />
            </div>
          </div>
          {p.description && <div className="card p-4"><h2 className="font-bold">Descrição</h2><p className="mt-2 whitespace-pre-line text-[14.5px] leading-relaxed text-ink/75">{p.description}</p></div>}
          {(p.shipping_fee != null || p.delivery_time) && (
            <div className="card flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
              <span className="flex items-center gap-2 font-semibold text-ink"><Truck className="h-4 w-4 text-promo" />Envio e entrega</span>
              {p.shipping_fee != null && <span className="text-ink/70">Frete: <b className="text-ink">{Number(p.shipping_fee) === 0 ? "Grátis" : kz(p.shipping_fee)}</b></span>}
              {p.delivery_time && <span className="text-ink/70">Prazo: <b className="text-ink">{p.delivery_time}</b></span>}
            </div>
          )}
          {p.video_url && (
            <div className="card overflow-hidden p-0">
              {(() => {
                const v = p.video_url ?? "";
                const yt = v.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{6,})/);
                return yt ? (
                  <iframe src={`https://www.youtube.com/embed/${yt[1]}`} title="Vídeo do produto" className="aspect-video w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                ) : (
                  <video src={v} controls playsInline className="aspect-video w-full bg-black object-contain" />
                );
              })()}
            </div>
          )}
          {specs.length > 0 && (
            <div className="card p-4">
              <h2 className="font-bold">Especificações</h2>
              <dl className="mt-2 divide-y divide-brand-100 text-sm">
                {specs.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-ink/55">{k}</dt><dd className="text-right font-medium">{String(v)}</dd></div>)}
              </dl>
            </div>
          )}
        </div>
        <aside className="space-y-4">
          <Link href={`/loja/${store.slug}`} className="card flex items-center gap-3 p-4">
            <StoreAvatar store={store} size={52} />
            <div className="min-w-0">
              <p className="flex items-center gap-1 font-bold">{store.name}{store.is_official && <BadgeCheck className="h-4 w-4 text-brand-600" />}</p>
              <p className="flex items-center gap-1 text-xs text-ink/55"><MapPin className="h-3.5 w-3.5" />{store.city}, {store.province} · <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{Number(store.rating).toFixed(1)}</p>
              <p className="mt-1 text-sm font-semibold text-brand-600">Visitar loja</p>
            </div>
          </Link>
          <StoreChat storeId={store.id} storeName={store.name} />
          <div className="card space-y-3 p-4 text-sm">
            <p className="font-bold">Entrega</p>
            {store.delivery_methods.map((d) => <p key={d} className="flex items-start gap-2 text-ink/70"><Truck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{DELIVERY[d] ?? d}</p>)}
            <p className="flex items-start gap-2 text-ink/70"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />Pagamento só é confirmado após verificação</p>
            <p className="flex items-start gap-2 text-ink/70"><RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />Devolução em 7 dias se o produto chegar com defeito</p>
          </div>
        </aside>
      </div>

      <RecoRail kind="bought_together" productId={p.id} title="Compre juntamente" subtitle="Clientes também compraram ou combinam com este produto" />
      <ProductReviews productId={p.id} rating={Number(p.rating)} count={p.rating_count} storeName={store.name} />
      <RecoRail kind="similar" productId={p.id} title="Produtos semelhantes" />
      <RecoRail kind="for_you" productId={p.id} exclude={[p.id]} title="Também pode gostar" subtitle="Com base no que tem visto" />
    </div>
  );
}
