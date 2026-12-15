import Link from "@/components/ui/native-link";
import { WaLink } from "@/components/store/wa-link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { BadgeCheck, CalendarDays, Mail, MapPin, MessageCircle, Package, Phone, ShoppingBag, Star, Truck } from "lucide-react";
import { ShareButton } from "@/components/store/share-button";
import { ProductCard } from "@/components/store/product-card";
import { getCategories, getProducts, getStore } from "@/lib/data/queries";
import { DELIVERY, SITE_URL } from "@/lib/utils";
import { ProductGrid } from "@/components/store/product-card";
import { StoreAvatar } from "@/components/store/store-avatar";
import { FollowButton } from "@/components/store/follow-button";
import { StoreChat } from "@/components/store/store-chat";
import { ServiceList } from "@/components/store/service-list";
import { AnimatedGradient } from "@/components/effects/animated-gradient";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { QRCode } from "@/components/effects/qr-code";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumb, pageMetadata } from "@/lib/seo";
import { SERVICE_SELECT, type Service } from "@/lib/services";
import { supabasePublic } from "@/lib/supabase/server";
import { ServiceVenue } from "@/components/store/service-venue";
import { getVenueAvailability } from "@/lib/data/venues";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = await getStore((await params).slug);
  if (!s) return {};
  return {
    ...pageMetadata(s.name, s.description?.trim() || `Explore os ${s.store_type === "servicos" ? "serviços" : "produtos"} de ${s.name} no Roque Santeiro Express.`, `/loja/${s.slug}`, s.banner_url || s.logo_url),
    ...(s.is_demo ? { robots: { index: false } } : {}),
  };
}

export default async function StorePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ cat?: string; ordem?: string; aba?: string }> }) {
  const { slug } = await params;
  if (slug === "roque-barbearia") permanentRedirect("/loja/barbearia-kandengue-style");
  if (slug === "roque-beauty-salao") permanentRedirect("/loja/salao-beleza-da-banda");
  const sp = await searchParams;
  const store = await getStore(slug);
  if (!store) notFound();
  const serviceQuery = supabasePublic().from("services").select(SERVICE_SELECT).eq("store_id", store.id).eq("active", true).order("name");
  if (store.store_type === "servicos") {
    const [{ data }, availability] = await Promise.all([serviceQuery, getVenueAvailability([store.id])]);
    return <ServiceVenue store={store} services={(data ?? []) as unknown as Service[]} availability={availability[store.id]} />;
  }
  const [cats, { products, total }, all, { data: servicesData }] = await Promise.all([
    getCategories(),
    getProducts({ store: store.id, category: sp.cat, sort: sp.ordem, limit: 40 }),
    getProducts({ store: store.id, limit: 200 }),
    serviceQuery,
  ]);
  const services = (servicesData ?? []) as unknown as Service[];
  const storeCats = cats.filter((c) => all.products.some((p) => p.category_id === c.id));
  const tabServices = sp.aba === "servicos";
  const url = `${SITE_URL}/loja/${store.slug}`;
  const sold = all.products.reduce((a, p) => a + (p.sold_count ?? 0), 0);
  const rc = all.products.reduce((a, p) => a + (p.rating_count ?? 0), 0);
  const avg = rc ? all.products.reduce((a, p) => a + Number(p.rating) * (p.rating_count ?? 0), 0) / rc : 0;
  const highlights = [...all.products].sort((a, b) => (b.sold_count - a.sold_count) || (+new Date(b.created_at) - +new Date(a.created_at))).slice(0, 4);
  const stats: [typeof Package, string, string][] = [[Package, String(all.total), "produtos"], ...(sold > 0 ? [[ShoppingBag, String(sold), "vendidos"] as [typeof Package, string, string]] : []), ...(rc > 0 ? [[Star, avg.toFixed(1), `${rc} avaliações`] as [typeof Package, string, string]] : []), [CalendarDays, String(new Date(store.created_at).getFullYear()), "no Roque Santeiro"]];

  return (
    <div className="pt-3">
      <JsonLd data={breadcrumb([{ name: "Lojas", path: "/lojas" }, { name: store.name, path: `/loja/${store.slug}` }])} />
      <section className="card relative overflow-hidden p-0">
        <div className="relative h-36 sm:h-56">
          {store.banner_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.banner_url} alt="" fetchPriority="high" className="h-full w-full object-cover" />
          ) : <AnimatedGradient />}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/30 to-transparent" />
        </div>
        <div className="relative flex flex-col gap-2 px-4 pb-3 sm:flex-row sm:items-end sm:gap-4 sm:px-6">
          <span className="-mt-12 w-fit rounded-[30%] bg-white p-1 shadow-2xl ring-2 ring-gold/50 sm:-mt-14"><StoreAvatar store={store} size={88} /></span>
          <div className="min-w-0 sm:pb-1">
            {store.is_demo ? <span className="w-fit rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white">Demonstração</span> : store.is_official ? <span className="gold-text text-[11px] font-bold uppercase tracking-[0.25em]">Loja oficial</span> : <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/45">Loja verificada</span>}
            <h1 className="flex items-center gap-1.5 text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-3xl">
              <BlurReveal>{store.name}</BlurReveal>{!store.is_demo && <BadgeCheck className="h-5 w-5 shrink-0 text-gold-700" />}
            </h1>
            <p className="flex items-center gap-1 text-[13px] text-ink/55"><MapPin className="h-4 w-4" />{[store.city, store.province].filter(Boolean).join(", ")}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-px bg-neutral-900/5">
          {stats.map(([I, v, l]) => (
            <div key={l} className="flex flex-1 basis-[calc(50%-1px)] items-center gap-2.5 bg-slate-50 px-4 py-3 sm:basis-0">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-neutral-900/[0.04]"><I className="h-4 w-4 text-gold-700" /></span>
              <span><b className="block text-base leading-tight">{v}</b><span className="text-[11px] text-ink/55">{l}</span></span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-6">
          {store.description && <p className="flex-1 text-sm text-ink/75">{store.description}</p>}
          <div className="flex flex-wrap gap-2">
                        <FollowButton storeId={store.id} storeSlug={store.slug} />
            {store.phone && <a href={`tel:${store.phone.replace(/\s/g, "")}`} className="btn-ghost"><Phone className="h-4 w-4" />Ligar</a>}
            <ShareButton title={store.name} url={url} />
          </div>
        </div>
        <div className="px-4 pb-4 sm:px-6"><StoreChat storeId={store.id} storeName={store.name} /></div>
      </section>

      <nav aria-label="Secções da loja" className="mx-auto mt-4 grid w-full max-w-sm grid-cols-2 rounded-full bg-neutral-900/[0.06] p-1 text-center text-sm font-semibold">
        <Link href={`/loja/${store.slug}`} scroll={false} aria-current={!tabServices ? "page" : undefined} className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full transition ${!tabServices ? "bg-white text-ink shadow-sm" : "text-ink/60"}`}><Package className="size-4" aria-hidden />Produtos</Link>
        <Link href={`/loja/${store.slug}?aba=servicos`} scroll={false} aria-current={tabServices ? "page" : undefined} className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full transition ${tabServices ? "bg-white text-ink shadow-sm" : "text-ink/60"}`}><CalendarDays className="size-4" aria-hidden />Serviços{services.length > 0 && <span className="rounded-full bg-neutral-950 px-1.5 text-[10px] leading-4 text-white">{services.length}</span>}</Link>
      </nav>

      {tabServices ? (
        <section id="servicos" aria-labelledby="store-services-title" className="mx-auto mt-5 max-w-2xl">
          <h2 id="store-services-title" className="mb-3 px-1 text-xl font-extrabold tracking-tight">Agende na {store.name}</h2>
          {services.length > 0 ? <ServiceList services={services} /> : (
            <div className="rounded-[1.4rem] border border-line bg-white p-6 text-center">
              <CalendarDays className="mx-auto size-8 text-ink/30" aria-hidden />
              <p className="mt-2 font-semibold">Ainda não há serviços para agendar nesta loja.</p>
              <p className="mt-1 text-sm text-ink/60">Barbearia, salão, maquilhagem e outros serviços aparecem aqui assim que forem publicados.</p>
              <WaLink text={`Olá! Gostaria de saber que serviços a ${store.name} tem disponíveis.`} className="btn-ghost mt-4 min-h-11"><MessageCircle className="size-4" aria-hidden />Perguntar pelo WhatsApp</WaLink>
            </div>
          )}
        </section>
      ) : (<>
      {store.video_url && (
        <section className="card mt-4 overflow-hidden p-0">
          {(() => {
            const v = store.video_url ?? "";
            const yt = v.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{6,})/);
            return yt ? (
              <iframe src={`https://www.youtube.com/embed/${yt[1]}`} title={`Vídeo de ${store.name}`} className="aspect-video w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            ) : (
              <video src={v} controls playsInline className="aspect-video w-full bg-black object-contain" />
            );
          })()}
        </section>
      )}

      {highlights.length > 0 && !sp.cat && (
        <section className="mt-5">
          <h2 className="mb-2 px-1 text-lg font-extrabold">{sold > 0 ? "Mais vendidos da loja" : "Novidades da loja"}</h2>
          <div className="no-scrollbar -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1">
            {highlights.map((p) => <div key={p.id} className="w-[44%] shrink-0 snap-start sm:w-56"><ProductCard p={p} /></div>)}
          </div>
        </section>
      )}

      <div className="no-scrollbar sticky top-[calc(env(safe-area-inset-top)+64px)] z-30 -mx-3 mt-5 flex gap-2 overflow-x-auto bg-[#ffffff]/85 px-3 py-2 backdrop-blur-xl md:top-[118px]">
        <Link href={`/loja/${store.slug}`} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${!sp.cat ? "bg-neutral-950 text-white" : "bg-neutral-900/[0.05] text-ink/70"}`}>Todos</Link>
        {storeCats.map((c) => (
          <Link key={c.id} href={`/loja/${store.slug}?cat=${c.id}`} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${sp.cat === c.id ? "bg-neutral-950 text-white" : "bg-neutral-900/[0.05] text-ink/70"}`}>{c.name}</Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_280px]">
        <div>
          <p className="mb-2 px-1 text-sm text-ink/55">{total} produtos</p>
          <ProductGrid products={products} className="lg:grid-cols-4" />
        </div>
        <aside className="space-y-3">
          <div className="card space-y-2 p-4 text-sm">
            <p className="font-bold">Contactos</p>
            {store.phone && <p className="flex items-center gap-2 text-ink/70"><Phone className="h-4 w-4 text-brand-600" />{store.phone}</p>}
            {store.email && <p className="flex items-center gap-2 break-all text-ink/70"><Mail className="h-4 w-4 shrink-0 text-brand-600" />{store.email}</p>}
            {store.address && <p className="flex items-start gap-2 text-ink/70"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{store.address}</p>}
            <p className="pt-2 font-bold">Entrega</p>
            {store.delivery_methods.map((d) => <p key={d} className="flex items-start gap-2 text-ink/70"><Truck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{DELIVERY[d] ?? d}</p>)}
          </div>
          <div className="card flex flex-col items-center gap-2 p-4 text-center">
            <QRCode value={url} size={150} />
            <p className="text-xs text-ink/55">Partilhe esta loja: aponte a câmara para o código</p>
          </div>
        </aside>
      </div>
      </>)}
    </div>
  );
}
