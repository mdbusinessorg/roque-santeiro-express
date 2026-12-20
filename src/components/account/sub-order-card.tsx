"use client";

import Link from "@/components/ui/native-link";
import { motion } from "motion/react";
import { AlertTriangle, Check, ChevronDown, Package, Store, Truck } from "lucide-react";
import { DELIVERY, SUB_STATUS, kz } from "@/lib/utils";

export type SubEvent = { id?: number; status: string; note: string | null; created_at: string };
export type SubOrder = {
  id: string; status: string; delivery_method: string; shipping_fee: number; subtotal: number; tracking_code: string | null; received_confirmed_at: string | null;
  carrier?: string | null; estimated_delivery?: string | null;
  stores: { name: string; slug: string; whatsapp: string | null };
  order_items: { id: string; name: string; image: string; unit_price: number; quantity: number; line_total: number; product_id?: string; variant_color?: string; variant_size?: string }[];
  sub_order_events?: SubEvent[];
};
export const FLOW = ["new", "payment_processing", "payment_confirmed", "preparing", "packed", "left_store", "handed_over", "in_transit", "at_hub", "out_for_delivery", "delivered"];
const ALIAS: Record<string, string> = { confirmed: "preparing", ready: "packed", shipped: "handed_over" };
const MILESTONES = ["payment_confirmed", "left_store", "in_transit", "delivered"];
const fmt = (d: string) => new Date(d).toLocaleString("pt-AO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export function Timeline({ status, events, createdAt }: { status: string; events: SubEvent[]; createdAt?: string }) {
  const evs = [...events].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
  const reached = new Map<string, SubEvent>();
  if (createdAt) reached.set("new", { status: "new", note: null, created_at: createdAt });
  evs.forEach((e) => reached.set(ALIAS[e.status] ?? e.status, e));
  const cur = ALIAS[status] ?? status;
  const bad = ["exception", "cancelled", "returned", "payment_failed"].includes(cur);
  const lastIdx = Math.max(FLOW.indexOf(cur), ...FLOW.map((s, i) => (reached.has(s) ? i : -1)));
  const steps = FLOW.filter((s, i) => reached.has(s) || i <= lastIdx + 1 || MILESTONES.includes(s)).filter((s, i, a) => !(s.startsWith("payment") && s !== "payment_confirmed" && !reached.has(s) && i < a.indexOf(cur)));
  return (
    <ol className="relative mt-4 space-y-0">
      {steps.map((s, i) => {
        const e = reached.get(s); const done = !!e || FLOW.indexOf(s) <= lastIdx; const active = s === cur && !bad;
        return (
          <li key={s} aria-current={active ? "step" : undefined} className="relative flex gap-3 pb-3">
            {i < steps.length - 1 && <span aria-hidden="true" className={`absolute bottom-0 left-[11px] top-6 w-0.5 ${done && FLOW.indexOf(steps[i + 1]) <= lastIdx ? "bg-neutral-900" : "bg-line"}`} />}
            <span aria-hidden="true" className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border ${done ? "border-neutral-900 bg-neutral-900 text-white" : "border-transparent"}`}>
              {done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              {!done && <span className="size-2.5 rounded-full border border-neutral-400 bg-white" />}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={`text-sm ${done ? "font-semibold text-ink" : "text-ink/65"}`}>{SUB_STATUS[s]}</p>
              {e && <p className="text-[11.5px] text-ink/65 [overflow-wrap:anywhere]">{fmt(e.created_at)}{e.note ? ` · ${e.note}` : ""}</p>}
            </div>
          </li>
        );
      })}
      {bad && (
        <li className="mt-2 flex items-center gap-2 rounded-2xl bg-brand-50 p-3 text-sm font-semibold text-brand-700"><AlertTriangle className="h-4 w-4" />{SUB_STATUS[cur]}{reached.get(cur)?.note ? ` — ${reached.get(cur)?.note}` : ""}</li>
      )}
      {evs.length > 0 && (
        <li className="mt-3 list-none">
          <details className="group rounded-2xl bg-mist text-xs">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
              Histórico completo ({evs.length}) <ChevronDown aria-hidden="true" className="size-4 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
            </summary>
            <ul className="space-y-1.5 border-t border-line px-3 py-3">
              {[...evs].reverse().map((e, i) => (
                <li key={e.id ?? i} className="flex flex-wrap justify-between gap-x-3 gap-y-1"><span className="min-w-0 font-medium break-words">{SUB_STATUS[e.status] ?? e.status}{e.note ? <span className="font-normal text-ink/65"> · {e.note}</span> : null}</span><span className="text-ink/65">{fmt(e.created_at)}</span></li>
              ))}
            </ul>
          </details>
        </li>
      )}
    </ol>
  );
}

export function SubOrderCard({ s, onConfirm, createdAt, consolidated }: { s: SubOrder; onConfirm?: (id: string) => void; createdAt?: string; consolidated?: boolean }) {
  const events = s.sub_order_events ?? [];
  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="max-w-full min-w-0"><Link href={`/loja/${s.stores.slug}`} title={s.stores.name} className="flex min-w-0 items-center gap-2 font-bold text-ink hover:text-brand-600"><Store aria-hidden="true" className="size-4 shrink-0" /><span className="truncate">{s.stores.name}</span></Link></h3>
        <motion.span key={s.status} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="shrink-0 rounded-full bg-mist px-2.5 py-1 text-xs font-bold text-ink">{SUB_STATUS[s.status]}</motion.span>
      </div>
      <ul className="my-4 divide-y divide-line rounded-xl bg-mist/60 px-3">
        {s.order_items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 py-3">
            {i.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.image} alt="" className="size-12 shrink-0 rounded-lg bg-white object-contain p-1" />
            ) : <Package aria-hidden="true" className="size-12 shrink-0 rounded-lg bg-white p-3 text-ink/60" />}
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold">{i.name}</p>
              {(i.variant_color || i.variant_size) && <p className="text-xs text-ink/65">{[i.variant_color, i.variant_size].filter(Boolean).join(" · ")}</p>}
              <p className="mt-0.5 text-xs text-ink/65">Qtd. {i.quantity}</p>
            </div>
            <p className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums">{kz(i.line_total)}</p>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-2 border-b border-line pb-4 text-xs text-ink/65">
        <span className="flex items-center gap-1"><Truck className="h-3.5 w-3.5" />{consolidated ? "Incluída na entrega da encomenda" : `${DELIVERY[s.delivery_method]} · ${kz(s.shipping_fee)}`}</span>
        {s.carrier && <span>Transportador: <b className="text-ink">{s.carrier}</b></span>}
        {s.tracking_code && <span className="min-w-0 [overflow-wrap:anywhere]">Código: <b className="font-mono text-ink">{s.tracking_code}</b></span>}
        {s.estimated_delivery && s.status !== "delivered" && <span>Previsão: <b className="text-ink">{new Date(s.estimated_delivery).toLocaleDateString("pt-AO")}</b></span>}
      </div>
      <Timeline status={s.status} events={events} createdAt={createdAt} />
      {onConfirm && s.status === "delivered" && !s.received_confirmed_at && <button onClick={() => onConfirm(s.id)} className="btn-primary mt-3 w-full"><Package className="h-4 w-4" />Confirmar que recebi</button>}
      {s.received_confirmed_at && <p className="mt-3 text-xs font-semibold text-emerald-600">Recepção confirmada em {new Date(s.received_confirmed_at).toLocaleDateString("pt-AO")}</p>}
    </article>
  );
}
