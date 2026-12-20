"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Star, Tag } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton, Toast } from "@/components/ui/feedback";
import { rpcError } from "@/lib/rpc-error";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn, discountPct, kz } from "@/lib/utils";
import type { ProductVariant } from "@/lib/product-variants";
import { VariantEditor, cleanVariants } from "@/components/seller/variant-editor";

type Row = { id: string; name: string; images: string[]; price: number; compare_at_price: number | null; featured: boolean; variants: ProductVariant[]; stores: { name: string } | null };
const PCTS = [5, 10, 15, 20, 30];
const FILTERS = [["all", "Todos"], ["promo", "Em promoção"], ["featured", "Em destaque"]] as const;

/** Preço promocional arredondado a valores redondos, sempre abaixo do preço normal. */
function promoPrice(price: number, pct: number) {
  const step = price >= 20000 ? 500 : price >= 2000 ? 100 : 10;
  return Math.max(step, Math.floor((price * (1 - pct / 100)) / step) * step);
}
const inPromo = (r: Row) => discountPct(Number(r.price), r.compare_at_price ? Number(r.compare_at_price) : null) > 0;

function Editor() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<(typeof FILTERS)[number][0]>("all");
  const [pct, setPct] = useState(10);
  const [busy, setBusy] = useState<string>();
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();

  useEffect(() => {
    void supabaseBrowser().from("products").select("id,name,images,price,compare_at_price,featured,variants,stores!inner(name,status)")
      .eq("status", "active").eq("stores.status", "approved").order("name").limit(1000)
      .then(({ data, error }) => { if (error) setMessage({ text: rpcError(error), error: true }); setRows((data ?? []) as unknown as Row[]); });
  }, []);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => (!term || r.name.toLowerCase().includes(term)) && (only === "all" || (only === "promo" ? inPromo(r) : r.featured)));
  }, [rows, q, only]);

  async function change(row: Row, value: Partial<Row>, text: string) {
    if (busy) return;
    setBusy(row.id); setMessage(undefined);
    const { error } = await supabaseBrowser().from("products").update(value).eq("id", row.id);
    if (error) setMessage({ text: rpcError(error), error: true });
    else { setRows((all) => (all ?? []).map((r) => r.id === row.id ? { ...r, ...value } : r)); setMessage({ text }); }
    setBusy(undefined);
  }
  function togglePromo(row: Row) {
    if (inPromo(row)) return change(row, { price: Number(row.compare_at_price), compare_at_price: null }, "Promoção terminada: o produto voltou ao preço normal.");
    const price = promoPrice(Number(row.price), pct);
    return change(row, { price, compare_at_price: Number(row.price) }, `Promoção activada: ${kz(price)} em vez de ${kz(row.price)}.`);
  }

  if (!rows) return <Skeleton className="h-60" />;
  return (
    <div className="max-w-4xl space-y-3">
      <p className="text-sm text-ink/65">Active a promoção para baixar o preço e mostrar o selo «Promoção» com o preço antigo riscado. «Destaque» põe o produto nas secções de destaque da página inicial. As alterações aparecem no site em cerca de um minuto.</p>
      <div className="card sticky top-2 z-10 space-y-2 p-3">
        <label className="relative block"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar produto" className="input pl-9" />
        </label>
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
          {FILTERS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={only === id} onClick={() => setOnly(id)} className={cn("min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold", only === id ? "bg-neutral-950 text-white" : "bg-neutral-900/[0.06]")}>{label}</button>
          ))}
          <span className="ml-auto shrink-0 text-xs text-ink/60">Desconto</span>
          <select value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-label="Percentagem de desconto" className="input h-10 w-24 shrink-0 py-0">
            {PCTS.map((v) => <option key={v} value={v}>{v}%</option>)}
          </select>
        </div>
      </div>
      {!shown.length && <p className="card p-8 text-center text-sm text-ink/60">Nenhum produto encontrado.</p>}
      {shown.map((r) => <ProductRow key={r.id} r={r} pct={pct} busy={busy} onVariants={v => void change(r, { variants: cleanVariants(v, r.images) }, "Opções guardadas.")} onPromo={() => void togglePromo(r)} onFeatured={() => void change(r, { featured: !r.featured }, r.featured ? "Retirado dos destaques." : "Adicionado aos destaques.")} />)}
      {message && <Toast error={message.error} onClose={() => setMessage(undefined)}>{message.text}</Toast>}
    </div>
  );
}

function ProductRow({ r, pct, busy, onPromo, onFeatured, onVariants }: { r: Row; pct: number; busy?: string; onPromo: () => void; onFeatured: () => void; onVariants: (v: ProductVariant[]) => void }) {
  const promo = inPromo(r);
  const [variants, setVariants] = useState(r.variants);
  return (
    <div className={cn("card flex flex-wrap items-center gap-3 p-3", busy === r.id && "opacity-60")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={r.images?.[0] || "/p/smartphone.webp"} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl bg-mist object-contain p-1" />
      <div className="min-w-0 flex-1 basis-40">
        <p className="line-clamp-1 text-sm font-semibold">{r.name}</p>
        <p className="text-xs text-ink/55">{r.stores?.name}</p>
        <p className="text-sm"><b className={promo ? "text-promo" : undefined}>{kz(r.price)}</b>{promo && <span className="ml-2 text-xs text-ink/45 line-through">{kz(r.compare_at_price)}</span>}</p>
      </div>
      <details className="w-full"><summary className="cursor-pointer py-2 text-sm font-semibold">Editar tamanhos e cores</summary>
        <form className="space-y-2" onSubmit={e => { e.preventDefault(); onVariants(variants); }}>
          <VariantEditor variants={variants} images={r.images} onChange={setVariants} />
          <button className="btn-primary" disabled={!!busy}>Guardar opções</button>
        </form>
      </details>
      <div className="flex w-full gap-2 sm:w-auto">
        <button type="button" disabled={Boolean(busy)} aria-pressed={promo} onClick={onPromo} className={cn("flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold", promo ? "bg-promo text-white" : "bg-neutral-900/[0.06]")}>
          <Tag className="h-4 w-4" />{promo ? "Em promoção" : `Promoção -${pct}%`}
        </button>
        <button type="button" disabled={Boolean(busy)} aria-pressed={r.featured} onClick={onFeatured} className={cn("flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold", r.featured ? "bg-neutral-950 text-white" : "bg-neutral-900/[0.06]")}>
          <Star className={cn("h-4 w-4", r.featured && "fill-white")} />Destaque
        </button>
      </div>
    </div>
  );
}

export default function AdminProducts() {
  return <AdminShell roqueOnly><Editor /></AdminShell>;
}
