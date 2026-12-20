import Link from "@/components/ui/native-link";
import { ArrowUpRight, Bike, Building2, Car, ChevronRight, LayoutGrid, Search, Shapes, type LucideIcon } from "lucide-react";
import { getCategories } from "@/lib/data/queries";
import { pageMetadata } from "@/lib/seo";
import { supabasePublic } from "@/lib/supabase/server";
import { ShoppingGuideLinks } from "@/components/store/shopping-guide-links";

export const revalidate = 300;
export const metadata = pageMetadata("Categorias — comprar online em Angola", "Telemóveis, informática, TV e áudio, moda, electrodomésticos e mais. Escolha a categoria e compre online no Roque Santeiro Express.", "/categorias");

const UNIVERSES = [
  { href: "/universo/feminino", label: "Universo Feminino", hint: "Moda, beleza e acessórios para ela" },
  { href: "/universo/masculino", label: "Universo Masculino", hint: "Moda, gadgets e acessórios para ele" },
];

// Categorias abertas a novos anúncios: aparecem mesmo antes de terem produtos.
const OPEN: Record<string, LucideIcon> = { imoveis: Building2, "desporto-bicicletas": Bike, "automoveis-motos": Car, diversos: Shapes };

export default async function CategoriesPage() {
  const [all, { data }] = await Promise.all([
    getCategories(),
    supabasePublic().from("products").select("category_id,stores!inner(status)").eq("status", "active").eq("stores.status", "approved").limit(5000),
  ]);
  const counts = new Map<string, number>();
  for (const row of (data ?? []) as { category_id: string | null }[]) if (row.category_id) counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
  const amarros = all.find((c) => c.slug === "amarros");
  const count = (id: string) => counts.get(id) ?? 0;
  // Das mais cheias para as mais pequenas; sem produtos só aparecem as categorias novas.
  const cats = all.filter((c) => c.slug !== "amarros" && (count(c.id) > 0 || c.slug in OPEN)).sort((a, b) => count(b.id) - count(a.id));
  const total = cats.reduce((sum, c) => sum + count(c.id), 0);
  const label = (n: number) => (n ? `${n} ${n === 1 ? "produto" : "produtos"}` : "Em breve");

  return (
    <div className="pt-5">
      <header className="px-1">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Categorias</h1>
        <p className="mt-1 text-sm text-ink/60">{total} produtos em {cats.length} categorias, com entrega em Angola.</p>
      </header>
      <Link href="/pesquisa" className="mt-4 flex h-12 items-center gap-3 rounded-full border border-neutral-900/10 bg-white px-4 text-[15px] text-ink/45 transition active:scale-[0.99]">
        <Search className="size-[18px] text-neutral-500" />O que procura hoje?
      </Link>
      <ShoppingGuideLinks />

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cats.map((c, index) => {
          const Icon = OPEN[c.slug] ?? LayoutGrid;
          return (
          <Link key={c.id} href={`/categoria/${c.slug}`}
            className={`group relative flex min-h-[168px] flex-col overflow-hidden rounded-[1.4rem] border border-neutral-900/[0.07] bg-gradient-to-b from-white to-mist p-4 transition active:scale-[0.98] sm:hover:-translate-y-0.5 sm:hover:shadow-[0_18px_36px_-24px_rgba(24,24,27,0.45)] ${index === 0 ? "col-span-2 min-h-[190px]" : ""}`}>
            <span className="relative z-10 max-w-[70%]">
              <b className={`block font-extrabold leading-tight tracking-tight ${index === 0 ? "text-xl" : "text-[15px]"}`}>{c.name}</b>
              <span className="mt-0.5 block text-xs text-ink/55">{label(count(c.id))}</span>
            </span>
            {c.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.image_url} alt="" loading={index < 4 ? "eager" : "lazy"} className={`pointer-events-none absolute bottom-2 right-2 object-contain mix-blend-multiply transition duration-300 group-hover:scale-105 ${index === 0 ? "h-[78%] w-[46%]" : "h-[58%] w-[62%]"}`} />
            ) : <Icon className="absolute bottom-4 right-4 size-14 text-ink/15" />}
            <span className="relative z-10 mt-auto grid size-9 place-items-center rounded-full bg-neutral-950 text-white transition group-hover:bg-promo"><ArrowUpRight className="size-4" /></span>
          </Link>
          );
        })}
      </div>

      <h2 className="mb-2 mt-7 px-1 text-lg font-extrabold tracking-tight">Comprar por universo</h2>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {UNIVERSES.map((u) => (
          <Link key={u.href} href={u.href} className="flex min-h-[68px] items-center gap-3 rounded-[1.4rem] bg-neutral-950 px-5 py-4 text-white transition active:scale-[0.99]">
            <span className="min-w-0 flex-1"><b className="block text-[15px] font-extrabold tracking-tight">{u.label}</b><span className="block text-xs text-white/60">{u.hint}</span></span>
            <ChevronRight className="size-5 shrink-0 text-white/70" />
          </Link>
        ))}
      </div>

      {amarros && (
        <Link href="/categoria/amarros" className="card mt-2.5 flex items-center gap-4 p-4 transition active:scale-[0.99]">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-mist"><LayoutGrid className="size-6" /></span>
          <span className="min-w-0 flex-1">
            <b className="block font-extrabold tracking-tight">AMARROS</b>
            <span className="block text-sm text-ink/60">Produtos de particulares vendidos pela Roque. Tem algo para vender? <b className="text-promo">Entregue à Roque</b> sem criar loja.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-ink/40" />
        </Link>
      )}
    </div>
  );
}
