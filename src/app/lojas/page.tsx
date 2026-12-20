import Link from "@/components/ui/native-link";
import { Suspense } from "react";
import { StoreSearch } from "@/components/store/store-search";
import { ArrowRight, BadgeCheck, Cigarette, MapPin, Package, Pill, Shirt, ShoppingBasket, Smartphone, Sofa, Sparkles, Store as StoreIcon, Star, Users, UtensilsCrossed, Wrench } from "lucide-react";
import { getStores, getStoreShowcase } from "@/lib/data/queries";
import { STORE_TYPES, type Store } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SlideUpText } from "@/components/effects/slide-up-text";
import { FollowersCount } from "@/components/store/followers-count";

export const revalidate = 60;
export const metadata = { title: "Lojas" };

const ORDER = ["comida", "supermercado", "farmacia", "electronica", "moda", "beleza", "casa", "tabacaria", "geral"];
const ICON: Record<string, typeof StoreIcon> = { comida: UtensilsCrossed, supermercado: ShoppingBasket, farmacia: Pill, electronica: Smartphone, moda: Shirt, beleza: Sparkles, casa: Sofa, tabacaria: Cigarette, geral: StoreIcon };
const LINE: Record<string, string> = {
  comida: "Restaurantes e takeaway", supermercado: "Mercearia, fruta e legumes", farmacia: "Higiene, protecção e suplementos", electronica: "Telemóveis, computadores e som",
  moda: "Roupa, calçado e acessórios", beleza: "Cuidados e perfumaria", casa: "Casa e cozinha", tabacaria: "Tabacaria e acessórios", geral: "Um pouco de tudo",
};
const JOIN_OPTIONS = [
  { href: "/vender", title: "Abrir loja de produtos", text: "Crie a sua montra e venda no Roque.", icon: StoreIcon },
  { href: "/vender/servicos", title: "Abrir um espaço de serviços", text: "Publique serviços e receba marcações.", icon: Wrench },
  { href: "/conta/consignacao", title: "AMARROS", text: "Entregue um produto à Roque para vendermos por si.", icon: Package },
  { href: "/partners", title: "Roque Partners", text: "Candidate-se ao programa de parceiros.", icon: Users },
];

function StoreCard({ s, sh }: { s: Store; sh?: { sold: number; count: number; images: string[] } }) {
  const type = s.store_type ?? "geral";
  const TypeIcon = ICON[type] ?? StoreIcon;
  const logo = s.logo_url || (s.is_official ? "/logo.png" : null);
  const initials = s.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  const previews = [...new Set(sh?.images)].slice(0, 3);
  return (
    <Link href={`/loja/${s.slug}`} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:border-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900">
      <div className="relative h-28 overflow-hidden bg-stone-100">
        {s.banner_url ? <img src={s.banner_url} alt="" className="h-full w-full object-cover object-center" />
          : previews.length ? <div className="flex h-full justify-center gap-px" aria-hidden>
            {previews.map((src) => <img key={src} src={src} alt="" className="h-full min-w-0 flex-1 bg-white object-contain p-2 mix-blend-multiply" />)}
          </div> : <TypeIcon aria-hidden className="absolute inset-0 m-auto size-10 text-stone-400" />}
        {(s.is_demo || s.is_official) && <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink">
          {!s.is_demo && <BadgeCheck aria-hidden className="size-3.5" />}{s.is_demo ? "Demonstração" : "Loja oficial"}
        </span>}
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4">
        <div className="relative -mt-7 mb-3 flex flex-wrap items-end justify-between gap-2">
          <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border-[3px] border-white bg-stone-100 text-lg font-bold text-stone-800 shadow-sm ring-1 ring-stone-200" aria-hidden>
            {logo ? <img src={logo} alt="" className="size-full object-cover object-center" /> : initials}
          </span>
          <span className="mb-0.5 inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700"><TypeIcon aria-hidden className="size-3.5" />{STORE_TYPES[type] ?? "Geral"}</span>
        </div>
        <h3 className="text-lg font-extrabold leading-tight tracking-tight text-ink">{s.name}</h3>
        <p className="mt-1 line-clamp-2 text-sm leading-snug text-ink/65">{s.description || LINE[type] || STORE_TYPES[type]}</p>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 text-xs text-ink/65">
          {s.rating > 0 && <span className="inline-flex items-center gap-1"><Star aria-hidden className="size-3.5 fill-amber-500 text-amber-600" />{s.rating.toFixed(1)}</span>}
          {sh && sh.count > 0 && <span>{sh.count} {sh.count === 1 ? "produto" : "produtos"}</span>}
          {sh && sh.sold > 0 && <span>{sh.sold} vendidos</span>}
          <FollowersCount storeId={s.id} />
          {(s.city || s.province) && <span className="inline-flex items-center gap-1"><MapPin aria-hidden className="size-3.5 shrink-0" />{[s.city, s.province].filter(Boolean).join(", ")}</span>}
        </div>
        <span className="mt-3 flex min-h-10 items-center justify-between border-t border-stone-200 pt-2 text-sm font-bold text-ink group-hover:underline">
          Visitar loja <ArrowRight aria-hidden className="size-4" />
        </span>
      </div>
    </Link>
  );
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default async function StoresPage({ searchParams }: { searchParams: Promise<{ tipo?: string; q?: string }> }) {
  const [stores, show, sp] = await Promise.all([getStores(), getStoreShowcase(), searchParams]);
  const productStores = stores.filter(s => s.store_type !== "servicos");
  const q = (sp.q ?? "").trim();
  const words = fold(q).split(/\s+/).filter(Boolean);
  const list0 = words.length
    ? productStores.filter((s) => {
        const hay = fold(`${s.name} ${s.description ?? ""} ${s.city ?? ""} ${s.province ?? ""} ${STORE_TYPES[s.store_type ?? "geral"] ?? ""}`);
        return words.every((w) => hay.includes(w));
      })
    : productStores;
  const official = list0.filter((x) => x.is_official);
  const rest = list0.filter((x) => !x.is_official);
  const rank = (a: Store, b: Store) => Number(b.is_official) - Number(a.is_official) || (show[b.id]?.sold ?? 0) - (show[a.id]?.sold ?? 0) || (show[b.id]?.count ?? 0) - (show[a.id]?.count ?? 0);
  const byType = (t: string) => rest.filter((s) => (s.store_type ?? "geral") === t).sort(rank);
  const active = ORDER.includes(sp.tipo ?? "") ? sp.tipo! : null;
  const types = q ? ORDER.filter((t) => byType(t).length) : active ? [active] : ORDER;
  const availableTypes = ORDER.filter((t) => list0.some((s) => (s.store_type ?? "geral") === t));
  const typeFilter = "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2";
  const selectedFilter = "border-stone-900 bg-stone-900 text-white";
  const idleFilter = "border-stone-200 bg-white text-stone-700 hover:border-stone-400";

  return (
    <div className="pb-[env(safe-area-inset-bottom)] pt-5">
      <section className="relative overflow-hidden rounded-[28px] border border-slate-900/10 bg-white px-5 py-7 sm:px-8 sm:py-10">
        <p className="gold-text text-[11px] font-bold uppercase tracking-[0.3em]">Mercado de lojas</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl"><SlideUpText>Lojas no Roque Santeiro</SlideUpText></h1>
        <p className="mt-2 max-w-lg text-sm text-ink/65">{list0.length} {list0.length === 1 ? "loja" : "lojas"}{q ? ` para “${q}”` : ""}. Visite, compare e fale directamente com o vendedor.</p>
      </section>

      <Suspense fallback={null}><StoreSearch /></Suspense>

      <nav className="mt-3 flex flex-wrap gap-2" aria-label="Tipos de loja">
        <Link href={q ? `/lojas?q=${encodeURIComponent(q)}` : "/lojas"} aria-current={!active ? "page" : undefined} className={cn(typeFilter, active ? idleFilter : selectedFilter)}>Todas</Link>
        {ORDER.filter((t) => availableTypes.includes(t) || t === active).map((t) => {
          const I = ICON[t];
          return <Link key={t} href={`/lojas?tipo=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={active === t ? "page" : undefined} className={cn(typeFilter, active === t ? selectedFilter : idleFilter)}><I aria-hidden className="size-4" />{STORE_TYPES[t]}</Link>;
        })}
      </nav>

      {official.filter((s) => !active || (s.store_type ?? "geral") === active).length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-extrabold tracking-tight text-ink">Loja oficial</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {official.filter((s) => !active || (s.store_type ?? "geral") === active).map((s) => <StoreCard key={s.id} s={s} sh={show[s.id]} />)}
          </div>
        </section>
      )}

      {q && !list0.length && (
        <div className="card mt-6 p-6 text-center">
          <p className="text-[15px] font-bold text-ink">Nenhuma loja encontrada para “{q}”.</p>
          <p className="mt-1 text-[13px] text-ink/60">Experimenta outro nome, tipo de loja ou cidade.</p>
          <Link href="/lojas" className="btn-ghost mt-4 inline-flex !px-5 !py-2.5 text-[13px]">Ver todas as lojas</Link>
        </div>
      )}

      {types.map((t) => {
        const list = byType(t);
        const I = ICON[t];
        if (!list.length && (!active || official.some((s) => (s.store_type ?? "geral") === t))) return null;
        return (
          <section key={t} className="mt-6" id={t}>
            <div className="mb-3 flex items-center gap-3 px-1">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-stone-100 text-stone-700"><I aria-hidden className="size-5" /></span>
              <div className="min-w-0"><h2 className="text-[19px] font-extrabold leading-tight tracking-tight text-ink">{STORE_TYPES[t]}</h2><p className="truncate text-[12px] text-ink/55">{LINE[t]}</p></div>
              <span className="ml-auto text-[12px] text-ink/45">{list.length} {list.length === 1 ? "loja" : "lojas"}</span>
            </div>
            {list.length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((s) => <StoreCard key={s.id} s={s} sh={show[s.id]} />)}
              </div>
            ) : (
              <div className="card flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-ink/65">Ainda sem lojas de {STORE_TYPES[t].toLowerCase()} verificadas. Seja a primeira a vender aqui.</p>
                <Link href="/vender" className="btn-ghost shrink-0 !px-4 !py-2 text-[13px]">Abrir a minha loja</Link>
              </div>
            )}
          </section>
        );
      })}

      <section aria-labelledby="participar" className="mt-9 rounded-[1.8rem] border border-neutral-200 bg-white p-4 sm:p-7">
        <h2 id="participar" className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">Faça parte do Roque Santeiro</h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/70">Conheça as opções de adesão e escolha a que melhor se adapta ao seu negócio.</p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {JOIN_OPTIONS.map(({ href, title, text, icon: Icon }) => (
            <li key={href} className="min-w-0">
              <Link href={href} className="group flex h-full min-h-18 items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm transition hover:border-gold/60 hover:bg-gold/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/10 text-neutral-900">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-sm font-extrabold leading-tight text-ink">{title}</strong>{" "}
                  <span className="mt-1 block text-xs leading-snug text-ink/70">{text}</span>
                </span>
                <ArrowRight aria-hidden className="size-4 shrink-0 text-ink/60" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
