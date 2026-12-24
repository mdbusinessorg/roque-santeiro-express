"use client";

import Link from "@/components/ui/native-link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Package } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PAY_STATUS, kz } from "@/lib/utils";

type Row = { id: string; code: string; total: number; payment_status: string; created_at: string; sub_orders: { id: string; status: string; order_items: { id: string; image: string | null; quantity: number; reviews: { id: string }[] | null }[] }[] };

const TABS = [
  { k: "", l: "Todas" },
  { k: "pagar", l: "Por pagar" },
  { k: "enviar", l: "Por enviar" },
  { k: "enviadas", l: "Enviadas" },
  { k: "avaliar", l: "Por avaliar" },
];
const SENT = ["left_store", "handed_over", "shipped", "in_transit", "at_hub", "out_for_delivery"];
function match(o: Row, k: string) {
  if (!k) return true;
  if (k === "pagar") return ["pending", "awaiting_confirmation"].includes(o.payment_status);
  if (k === "enviar") return o.payment_status === "paid" && o.sub_orders.some((s) => ["new", "confirmed", "preparing", "packed", "ready"].includes(s.status));
  if (k === "enviadas") return o.sub_orders.some((s) => SENT.includes(s.status));
  return o.sub_orders.some((s) => s.status === "delivered" && s.order_items.some((i) => !i.reviews?.length));
}

export default function OrdersPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState("");
  useEffect(() => setTab(new URLSearchParams(window.location.search).get("estado") ?? ""), []);
  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/entrar?next=/conta/encomendas"); return; }
    supabaseBrowser().from("orders").select("id,code,total,payment_status,created_at,sub_orders(id,status,order_items(id,image,quantity,reviews(id)))").eq("customer_id", user.id).order("created_at", { ascending: false })
      .then(({ data }) => setRows((data as Row[]) ?? []));
  }, [user, loading, router]);
  if (!rows) return <div className="skeleton mt-6 h-60" />;
  return (
    <div className="mx-auto max-w-2xl pt-5">
      <h1 className="mb-3 px-1 text-2xl font-extrabold tracking-tight">As minhas encomendas</h1>
      <div className="no-scrollbar -mx-3 mb-3 flex gap-2 overflow-x-auto px-3">
        {TABS.map((t) => (
          <button key={t.k} onClick={() => { setTab(t.k); window.history.replaceState(null, "", t.k ? `?estado=${t.k}` : window.location.pathname); }} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t.k ? "bg-neutral-900 text-white" : "bg-slate-900/10 text-ink/70 ring-1 ring-white/10"}`}>
            {t.l} <span className="opacity-60">{rows.filter((o) => match(o, t.k)).length}</span>
          </button>
        ))}
      </div>
      {!rows.filter((o) => match(o, tab)).length && <div className="card p-8 text-center"><Package className="mx-auto h-10 w-10 text-brand-400" /><p className="mt-2 text-sm text-ink/60">Ainda não fez encomendas.</p><Link href="/" className="btn-primary mt-4">Comprar</Link></div>}
      <div className="space-y-2">
        {rows.filter((o) => match(o, tab)).map((o) => {
          const items = o.sub_orders.flatMap((s) => s.order_items);
          const photos = items.map((i) => i.image).filter(Boolean).slice(0, 3) as string[];
          const count = items.reduce((t, i) => t + i.quantity, 0);
          return (
          <Link key={o.id} href={`/conta/encomendas/${o.id}`} className="card flex items-center gap-3.5 p-3.5 transition active:scale-[0.99]">
            <span className="flex shrink-0 -space-x-5">
              {photos.length ? photos.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt="" className="size-14 rounded-xl border-2 border-white object-cover shadow-sm" style={{ zIndex: photos.length - i }} />
              )) : <span className="grid size-14 place-items-center rounded-xl bg-mist"><Package className="size-6 text-ink/30" /></span>}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold">Encomenda {o.code}</span>
              <span className="block text-xs text-ink/55">{new Date(o.created_at).toLocaleDateString("pt-AO")} · {count} {count === 1 ? "artigo" : "artigos"} · {o.sub_orders.length} {o.sub_orders.length === 1 ? "loja" : "lojas"}</span>
              <span className={`mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${o.payment_status === "paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{PAY_STATUS[o.payment_status]}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[15px] font-extrabold text-brand-800">{kz(o.total)}</span>
            </span>
          </Link>
          );
        })}
      </div>
    </div>
  );
}
