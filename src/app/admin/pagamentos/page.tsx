"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, Clock3, FileText, Package, RefreshCw, Search, Wallet } from "lucide-react";
import Link from "@/components/ui/native-link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { sendServerPurchase } from "@/lib/tracking";
import { PAY_METHOD, PAY_STATUS, SUB_STATUS, kz } from "@/lib/utils";
import { AdminShell } from "@/components/admin/admin-shell";
import { WhatsAppIntents } from "@/components/admin/whatsapp-intents";

type Row = {
  id: string; code: string; total: number; subtotal: number; shipping_total: number; payment_status: string; payment_method: string;
  payment_reference: string | null; payment_proof_url: string | null; payment_declared_at?: string | null; contact_name: string; contact_phone: string; created_at: string;
  sub_orders: { id: string; status: string; subtotal: number; commission_amount: number; stores: { name: string };
    order_items: { id: string; image: string | null; name: string; quantity: number; line_total: number; variant_color?: string; variant_size?: string }[] }[];
};
type Payout = { id: string; amount: number; iban: string; stores: { name: string } };
type Metrics = { pending: number; pending_amount: number; paid_month: number; average_hours: number | null; monthly: { month: string; received: number }[] };

const FILTERS = ["awaiting_confirmation", "pending", "paid", "failed", "refunded", "partially_refunded"];
const TABS = [["", "Todas"], ["awaiting_confirmation", "A verificar"], ["pending", "Pendentes"], ["paid", "Pagas"]];
const PAGE_SIZE = 24;
const FIELD = "w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-neutral-900";
const ACTION = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-3.5 text-xs font-bold disabled:opacity-50";
const dateTime = (date: string) => new Date(date).toLocaleString("pt-AO", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Luanda" });
const relative = new Intl.RelativeTimeFormat("pt-PT", { numeric: "auto" });
function age(date: string) {
  const hours = Math.max(0, Math.floor((Date.now() - +new Date(date)) / 3_600_000));
  return hours < 1 ? "Há menos de 1 h" : hours < 24 ? relative.format(-hours, "hour") : relative.format(-Math.floor(hours / 24), "day");
}
function PaymentBadge({ status }: { status: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${status === "paid" ? "bg-emerald-100 text-emerald-900" : status === "failed" || status.includes("refunded") ? "bg-red-100 text-red-900" : "bg-amber-100 text-amber-950"}`}>{PAY_STATUS[status] ?? status}</span>;
}

function PaymentMetrics({ metrics }: { metrics: Metrics | null }) {
  const chart = metrics?.monthly ?? [];
  const peak = Math.max(1, ...chart.map(m => m.received));
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[
        { icon: Wallet, label: "Por confirmar", value: metrics ? kz(metrics.pending_amount) : "—", note: metrics ? `${metrics.pending} encomenda(s) por validar ou pagar` : "Sem dados" },
        { icon: CheckCircle2, label: "Pagamentos este mês", value: metrics?.paid_month ?? "—", note: "Confirmações registadas no ledger" },
        { icon: Clock3, label: "Tempo médio até confirmar", value: metrics?.average_hours != null ? `${new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 }).format(metrics.average_hours)} h` : "—", note: "Entre a compra e a confirmação, este mês" },
      ].map(({ icon: Icon, label, value, note }) => (
        <section key={label} className="card min-w-0 p-4">
          <span className="grid size-9 place-items-center rounded-xl bg-amber-100 text-amber-950"><Icon aria-hidden="true" className="size-4" /></span>
          <h3 className="mt-3 text-sm font-medium text-ink/70">{label}</h3>
          <p className="mt-1 break-words text-xl font-extrabold tabular-nums">{value}</p>
          <p className="mt-1 text-xs text-ink/65">{note}</p>
        </section>
      ))}
      <section className="card min-w-0 p-4">
        <h3 className="text-sm font-medium text-ink/70">Recebido nos últimos 6 meses</h3>
        <p className="mt-1 break-words text-xl font-extrabold tabular-nums">{metrics ? kz(chart.reduce((total, m) => total + m.received, 0)) : "—"}</p>
        <ul aria-label="Valores recebidos por mês" className="mt-3 grid grid-cols-6 gap-1">
          {chart.map(m => <li key={m.month} className="min-w-0 text-center" title={`${m.month}: ${kz(m.received)}`}>
            <span className="sr-only">{m.month}: {kz(m.received)}</span>
            <span aria-hidden="true" className="flex h-10 items-end justify-center border-b border-line">
              <span className="w-3/4 rounded-t-sm bg-amber-500" style={{ height: `${m.received / peak * 100}%` }} />
            </span>
            <span aria-hidden="true" className="text-[10px] text-ink/65">{m.month.slice(5)}</span>
          </li>)}
        </ul>
      </section>
    </div>
  );
}

export default function AdminPayments() {
  return <AdminShell><PaymentWorkspace /></AdminShell>;
}

function PaymentWorkspace() {
  const [filter, setFilter] = useState("");
  const [store, setStore] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [next, setNext] = useState(false);
  const [stores, setStores] = useState<{ id: string; name: string }[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [msg, setMsg] = useState("");
  const [listError, setListError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const sb = supabaseBrowser();
    let alive = true;
    void Promise.all([
      sb.rpc("admin_payment_metrics"),
      sb.from("stores").select("id,name").order("name"),
      sb.from("payouts").select("id, amount, iban, stores(name)").in("status", ["pending", "in_review", "approved", "processing"]).order("created_at"),
    ]).then(([summary, storesResult, payoutResult]) => {
      if (!alive) return;
      setMetrics(summary.data as Metrics | null);
      setStores(storesResult.data ?? []);
      setPayouts((payoutResult.data as unknown as Payout[]) ?? []);
      setSummaryError([summary.error, storesResult.error, payoutResult.error].some(Boolean) ? "Não foi possível carregar todos os indicadores ou opções. Atualize para tentar de novo." : "");
    });
    return () => { alive = false; };
  }, [revision]);

  const load = useCallback(async () => {
    const sb = supabaseBrowser();
    const select = "id,code,total,subtotal,shipping_total,payment_status,payment_method,payment_reference,payment_proof_url,payment_declared_at,contact_name,contact_phone,created_at,sub_orders(id,status,subtotal,commission_amount,stores(name),order_items(id,name,image,quantity,line_total,variant_color,variant_size))";
    let request = sb.from("orders")
      .select(store ? `${select}, scope:sub_orders!inner(store_id)` : select)
      .order("created_at", { ascending: false }).order("id").range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    if (filter) request = request.eq("payment_status", filter);
    if (store) request = request.eq("scope.store_id", store);
    if (from) request = request.gte("created_at", `${from}T00:00:00+01:00`);
    if (to) request = request.lte("created_at", `${to}T23:59:59.999999+01:00`);
    if (query) request = request.ilike("code", `%${query}%`);
    return request;
  }, [filter, from, page, query, store, to]);

  useEffect(() => {
    let alive = true;
    setRows(null);
    setListError("");
    void load().then(({ data, error }) => {
      if (!alive) return;
      if (error) setListError(rpcError(error));
      const found = (data as unknown as Row[]) ?? [];
      setRows(found.slice(0, PAGE_SIZE));
      setNext(found.length > PAGE_SIZE);
    });
    return () => { alive = false; };
  }, [load, revision]);

  const order = rows?.find(row => row.id === selected) ?? rows?.[0];

  async function setPay(o: Row, status: string) {
    if (busy || !confirm(`Marcar encomenda ${o.code} como "${PAY_STATUS[status]}"? Confirme que verificou o pagamento no banco.`)) return;
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("admin_set_payment", { p_order: o.id, p_status: status });
    if (!error && status === "paid") void sendServerPurchase(o.id);
    setMsg(error ? rpcError(error) : `${o.code}: ${PAY_STATUS[status]}`);
    setBusy(false);
    if (!error) setRevision(n => n + 1);
  }

  async function setTracking(o: Row, sub: Row["sub_orders"][number], status: string) {
    if (busy || !confirm(`Actualizar ${o.code} · ${sub.stores.name} para «${SUB_STATUS[status]}»?`)) return;
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("set_sub_order_status", { p_sub: sub.id, p_status: status, p_note: "Estado actualizado pela equipa Roque" });
    setMsg(error ? rpcError(error) : `${o.code} · ${sub.stores.name}: ${SUB_STATUS[status]}`);
    setBusy(false);
    if (!error) setRevision(n => n + 1);
  }

  return (
    <div className="space-y-4 pb-[calc(2rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="flex flex-wrap items-end justify-between gap-3 px-1 py-2">
        <div><h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Encomendas e pagamentos</h2><p className="mt-1 text-sm text-ink/65">Consulte pedidos, verifique comprovativos e acompanhe os recebimentos.</p></div>
        <div className="flex flex-wrap gap-2">
          <button className={`${ACTION} border border-line bg-white`} onClick={() => setRevision(n => n + 1)}><RefreshCw aria-hidden="true" className="size-4" /> Atualizar</button>
          <Link className={`${ACTION} bg-neutral-950 text-white`} href="/admin/financas">Central financeira <ArrowUpRight aria-hidden="true" className="size-4" /></Link>
        </div>
      </header>
      <PaymentMetrics metrics={metrics} />
      <WhatsAppIntents />
      {summaryError && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">{summaryError}</p>}
      <form onSubmit={e => { e.preventDefault(); setPage(0); setQuery(search.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "")); }} className="card grid items-end gap-2.5 p-3 sm:grid-cols-2 xl:grid-cols-[1.2fr_1.2fr_1fr_1fr_1.6fr]">
        <label className="grid gap-1 text-xs font-semibold">Estado
          <select className={FIELD} value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}>
            <option value="">Todos os estados</option>{FILTERS.map(f => <option key={f} value={f}>{PAY_STATUS[f]}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">Loja
          <select className={FIELD} value={store} onChange={e => { setStore(e.target.value); setPage(0); }}><option value="">Todas as lojas</option>{stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </label>
        <label className="grid min-w-0 gap-1 text-xs font-semibold">De<input className={FIELD} type="date" value={from} max={to || undefined} onChange={e => { setFrom(e.target.value); setPage(0); }} /></label>
        <label className="grid min-w-0 gap-1 text-xs font-semibold">Até<input className={FIELD} type="date" value={to} min={from || undefined} onChange={e => { setTo(e.target.value); setPage(0); }} /></label>
        <div className="flex min-w-0 items-end gap-1.5">
          <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold">Código da encomenda<input className={FIELD} type="search" maxLength={16} placeholder="RS-A7K9MX" value={search} onChange={e => { setSearch(e.target.value); if (!e.target.value) { setQuery(""); setPage(0); } }} /></label>
          <button aria-label="Pesquisar código" className="grid size-10 shrink-0 place-items-center rounded-xl bg-neutral-950 text-white"><Search aria-hidden="true" className="size-4" /></button>
        </div>
      </form>
      {msg && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">{msg}</p>}
      <section aria-label="Gestão de encomendas" className="card bg-mist p-3 sm:p-4">
        <div aria-label="Filtros rápidos" className="mb-3 flex flex-wrap gap-1.5">
          {TABS.map(([status, label]) => <button key={label} aria-pressed={filter === status} onClick={() => { setFilter(status); setPage(0); }} className={`${ACTION} ${filter === status ? "bg-amber-100 text-neutral-950" : "border border-line bg-white hover:bg-amber-50"}`}>{label}</button>)}
        </div>
        <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="min-w-0">
            <h3 className="mb-2 px-2 text-sm font-bold">Encomendas</h3>
            {listError ? <p role="alert" className="px-2 py-4 text-sm">{listError}</p> : !rows ? <p role="status" className="px-2 py-4 text-sm">A carregar encomendas…</p> : !rows.length ? <p className="px-2 py-4 text-sm text-ink/70">Sem encomendas com estes filtros.</p> : (
              <ul className="max-h-72 space-y-1 overflow-y-auto rounded-xl lg:max-h-[32rem]">
                {rows.map(row => <li key={row.id}>
                  <button aria-pressed={row.id === order?.id} onClick={() => setSelected(row.id)} className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-xl border px-3 py-2.5 text-left ${row.id === order?.id ? "border-amber-400 bg-amber-50" : "border-line bg-white hover:bg-amber-50"}`}>
                    <span className="min-w-0"><span className="block text-sm font-extrabold">{row.code}</span><span className="block truncate text-xs opacity-80">{row.contact_name}</span><span className="block text-[11px] opacity-75" title={dateTime(row.created_at)}>{age(row.created_at)}</span></span>
                    <span className="text-right"><span className="mb-1 block text-sm font-bold tabular-nums">{kz(row.total)}</span><PaymentBadge status={row.payment_status} /></span>
                  </button>
                </li>)}
              </ul>
            )}
            {(page > 0 || next) && <div className="mt-3 flex items-center justify-between gap-2 text-xs"><button className={`${ACTION} bg-white/10`} disabled={!page || !rows} onClick={() => setPage(n => n - 1)}>Anterior</button><span>Página {page + 1}</span><button className={`${ACTION} bg-white/10`} disabled={!next || !rows} onClick={() => setPage(n => n + 1)}>Seguinte</button></div>}
          </div>
          {order && (
            <article className="min-w-0 rounded-2xl border border-line bg-white p-4 text-neutral-950 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="text-xs font-semibold text-neutral-600">Detalhe da encomenda</p><h3 className="mt-0.5 text-xl font-extrabold">{order.code}</h3></div>
                <PaymentBadge status={order.payment_status} />
              </div>
              <div className="mt-4 grid gap-3 border-t border-amber-900/15 pt-3 text-sm sm:grid-cols-2">
                <div><p className="text-xs font-semibold text-neutral-600">Cliente</p><p className="break-words font-bold">{order.contact_name}</p><p className="break-words">{order.contact_phone}</p></div>
                <div><p className="text-xs font-semibold text-neutral-600">Pagamento</p><p className="font-bold">{PAY_METHOD[order.payment_method]}</p><p>{dateTime(order.created_at)}</p>{order.payment_reference && <p className="break-words">Ref. {order.payment_reference}</p>}</div>
              </div>
              <div className="my-4 space-y-3">
                {order.sub_orders.map(s => <section key={s.id}>
                  <h4 className="text-sm font-bold [overflow-wrap:anywhere]">{s.stores.name}</h4>
                    <p className="mb-2 text-xs text-neutral-600">{SUB_STATUS[s.status]} · {kz(s.subtotal)} · Comissão {kz(s.commission_amount)}</p>
                    {!["cancelled", "returned", "delivered", "refunded"].includes(s.status) && (
                      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={`Rastreio · ${s.stores.name}`}>
                        {(order.payment_status === "paid" || order.payment_method === "cash_on_delivery") &&
                          (["new", "confirmed", "payment_confirmed", "payment_processing"].includes(s.status) ? ["preparing"] :
                            ["preparing", "packed", "ready"].includes(s.status) ? ["shipped"] :
                              ["shipped", "left_store", "handed_over", "in_transit", "at_hub", "out_for_delivery", "exception"].includes(s.status) ? ["delivered"] : [])
                            .map(status => <button key={status} type="button" disabled={busy} onClick={() => setTracking(order, s, status)} className={`${ACTION} border border-line bg-white`}>{SUB_STATUS[status]}</button>)}
                        <button type="button" disabled={busy} onClick={() => setTracking(order, s, "cancelled")} className={`${ACTION} border border-red-200 bg-white text-red-800`}>Cancelar encomenda da loja</button>
                      </div>
                    )}
                  <ul className="grid gap-2 xl:grid-cols-2">
                    {s.order_items.map(i => <li key={i.id} className="flex min-w-0 gap-2 rounded-xl bg-white p-2 text-xs">
                      {i.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.image} alt="" width={40} height={40} className="size-10 shrink-0 rounded-lg bg-mist object-contain" />
                      ) : <Package aria-hidden="true" className="size-10 shrink-0 rounded-lg bg-mist p-2" />}
                      <span className="min-w-0 break-words"><strong>{[i.name, i.variant_color, i.variant_size].filter(Boolean).join(" · ")}</strong><span className="block text-neutral-600">{i.quantity} un. · {kz(i.line_total)}</span></span>
                    </li>)}
                  </ul>
                </section>)}
              </div>
              <dl className="grid grid-cols-3 gap-2 border-y border-amber-900/15 py-3 text-xs tabular-nums">
                {([["Produtos", order.subtotal], ["Portes", order.shipping_total], ["Total", order.total]] as const).map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-neutral-600">{label}</dt><dd className="break-words text-sm font-extrabold">{kz(value)}</dd></div>)}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                {order.payment_proof_url && <a href={order.payment_proof_url} target="_blank" rel="noreferrer" className={`${ACTION} bg-white`}><FileText aria-hidden="true" className="size-4" />Ver comprovativo</a>}
                {order.payment_status === "awaiting_confirmation" && order.payment_declared_at && (
                  <span className={`${ACTION} bg-amber-100 text-amber-950`}>Confirma sozinho às {new Date(+new Date(order.payment_declared_at) + 5 * 60_000).toLocaleTimeString("pt-AO", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Luanda" })}</span>
                )}
                {order.payment_status !== "paid" && <button disabled={busy} onClick={() => void setPay(order, "paid")} className={`${ACTION} bg-neutral-950 text-white`}>Confirmar pagamento</button>}
                {order.payment_status !== "failed" && order.payment_status !== "paid" && <button disabled={busy} onClick={() => void setPay(order, "failed")} className={`${ACTION} bg-red-100 text-red-900`}>Pagamento falhado</button>}
                {order.payment_status === "paid" && <button disabled={busy} onClick={() => void setPay(order, "refunded")} className={`${ACTION} bg-amber-200 text-amber-950`}>Reembolsado</button>}
              </div>
            </article>
          )}
        </div>
      </section>
      {payouts.length > 0 && <section className="card p-4 text-sm">
        <h3 className="mb-2 font-bold">Pedidos de levantamento</h3>
        {payouts.map(p => <div key={p.id} className="flex flex-wrap items-center gap-2 border-t border-line py-2"><span className="min-w-0 flex-1 break-words">{p.stores.name} · {kz(p.amount)} · {p.iban}</span><Link href="/admin/financas" className={`${ACTION} bg-neutral-950 text-white`}>Tratar na Central financeira</Link></div>)}
      </section>}
    </div>
  );
}
