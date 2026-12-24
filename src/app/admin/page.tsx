"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/ui/native-link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Bike, CheckCircle2, ClipboardList, Clock3, Eye, Package, Store, Wallet, XCircle } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { sendServerPurchase } from "@/lib/tracking";
import { PAY_METHOD, kz } from "@/lib/utils";
import { AdminShell } from "@/components/admin/admin-shell";

type Metrics = { pending: number; pending_amount: number; paid_month: number; average_hours: number | null; monthly: { month: string; received: number }[] };
type Visit = { anon: string; path: string; source: string; created_at: string };
type CashRow = { kind: string; amount: number; note: string; created_at: string };
const SOURCE_LABELS: Record<string, string> = { google: "Google", pesquisa: "Outros motores", facebook: "Facebook", instagram: "Instagram", whatsapp: "WhatsApp", tiktok: "TikTok", directo: "Directo", outro: "Outros" };
type PendingOrder = {
  id: string; code: string; total: number; payment_method: string; payment_reference: string | null;
  payment_proof_url: string | null; payment_declared_at: string | null; contact_name: string; created_at: string;
};

function useCountUp(value: number, duration = 0.9) {
  const [shown, setShown] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) { setShown(value); return; }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (duration * 1000));
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduce]);
  return shown;
}

function Kpi({ icon: Icon, label, value, note, tone = "bg-stone-100 text-stone-700", delay = 0 }: {
  icon: typeof Wallet; label: string; value: string; note: string; tone?: string; delay?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.section initial={reduce ? false : { opacity: 0, y: 16, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      className="min-w-0 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/80">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-stone-500">{label}</p>
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`}><Icon aria-hidden className="size-4" /></span>
      </div>
      <p className="mt-2 break-words text-2xl font-extrabold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-stone-500">{note}</p>
    </motion.section>
  );
}

function MiniChart({ data }: { data: { month: string; received: number }[] }) {
  if (!data.length) return null;
  const w = 560; const h = 120; const pad = 8;
  const peak = Math.max(1, ...data.map((m) => m.received));
  const step = (w - pad * 2) / Math.max(1, data.length - 1);
  const points = data.map((m, i) => [pad + i * step, h - pad - (m.received / peak) * (h - pad * 2)] as const);
  const line = points.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${points[points.length - 1][0].toFixed(1)},${h - pad} L${points[0][0].toFixed(1)},${h - pad} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Recebido por mês" className="mt-3 h-28 w-full">
      <defs>
        <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b91c1c" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#b91c1c" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#rev)" />
      <path d={line} fill="none" stroke="#b91c1c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="#fff" stroke="#b91c1c" strokeWidth="2" />)}
    </svg>
  );
}

const timeFmt = new Intl.DateTimeFormat("pt-AO", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Luanda" });

function Dashboard() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [ordersMonth, setOrdersMonth] = useState<number | null>(null);
  const [deliveries, setDeliveries] = useState<number | null>(null);
  const [pendingStores, setPendingStores] = useState<number | null>(null);
  const [awaiting, setAwaiting] = useState<PendingOrder[] | null>(null);
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [cash, setCash] = useState<CashRow[] | null>(null);
  const [busy, setBusy] = useState<string>();
  const [msg, setMsg] = useState("");
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    const sb = supabaseBrowser();
    const since = new Date(); since.setDate(1); since.setHours(0, 0, 0, 0);
    const [m, count, deliv, stores, wait] = await Promise.all([
      sb.rpc("admin_payment_metrics"),
      sb.from("orders").select("id", { count: "exact", head: true }).gte("created_at", since.toISOString()),
      sb.from("roque_deliveries").select("order_id", { count: "exact", head: true }).not("status", "in", "(delivered,cancelled)"),
      sb.from("stores").select("id", { count: "exact", head: true }).eq("status", "pending"),
      sb.from("orders").select("id,code,total,payment_method,payment_reference,payment_proof_url,payment_declared_at,contact_name,created_at")
        .eq("payment_status", "awaiting_confirmation").order("payment_declared_at", { ascending: true, nullsFirst: false }).limit(5),
    ]);
    const ago = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const [v, c] = await Promise.all([
      sb.from("page_views").select("anon,path,source,created_at").gte("created_at", ago).order("created_at", { ascending: false }).limit(5000),
      sb.from("cash_movements").select("kind,amount,note,created_at").order("created_at", { ascending: false }).limit(200),
    ]);
    setVisits((v.data as Visit[]) ?? []);
    setCash((c.data as CashRow[]) ?? []);
    setMetrics(m.data as Metrics | null);
    setOrdersMonth(count.count ?? 0);
    setDeliveries(deliv.count ?? 0);
    setPendingStores(stores.count ?? 0);
    setAwaiting((wait.data as PendingOrder[]) ?? []);
    setLoadError([m.error, count.error, deliv.error, stores.error, wait.error].some(Boolean) ? "Alguns indicadores não carregaram. Atualize a página." : "");
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function approve(o: PendingOrder) {
    if (busy) return;
    setBusy(o.id); setMsg("");
    const { error } = await supabaseBrowser().rpc("admin_set_payment", { p_order: o.id, p_status: "paid" });
    if (!error) void sendServerPurchase(o.id);
    setMsg(error ? rpcError(error) : `${o.code}: pagamento confirmado.`);
    setBusy(undefined);
    if (!error) void load();
  }
  async function reject(o: PendingOrder) {
    if (busy || !window.confirm(`Recusar o pagamento de ${o.code}? O cliente terá de enviar novo comprovativo.`)) return;
    setBusy(o.id); setMsg("");
    const { error } = await supabaseBrowser().rpc("admin_set_payment", { p_order: o.id, p_status: "failed" });
    setMsg(error ? rpcError(error) : `${o.code}: pagamento recusado.`);
    setBusy(undefined);
    if (!error) void load();
  }

  const now = Date.now();
  const day = 86_400_000;
  const inWindow = (iso: string, ms: number) => now - +new Date(iso) < ms;
  const visitorsIn = (ms: number) => new Set((visits ?? []).filter((v) => inWindow(v.created_at, ms)).map((v) => v.anon)).size;
  const viewsIn = (ms: number) => (visits ?? []).filter((v) => inWindow(v.created_at, ms)).length;
  const bySource = Object.entries((visits ?? []).reduce((acc, v) => {
    acc[v.source] = (acc[v.source] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>)).sort((a, b) => b[1] - a[1]);
  const sourceTotal = Math.max(1, bySource.reduce((t, [, n]) => t + n, 0));
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const cashMonth = (cash ?? []).filter((c) => +new Date(c.created_at) >= +monthStart);
  const cashIn = cashMonth.filter((c) => c.kind === "sale" || c.kind === "income").reduce((t, c) => t + Number(c.amount), 0);
  const cashOut = cashMonth.filter((c) => c.kind === "expense" || c.kind === "purchase").reduce((t, c) => t + Number(c.amount), 0);

  const received = metrics?.monthly?.length ? metrics.monthly[metrics.monthly.length - 1].received : 0;
  const receivedShown = useCountUp(Math.round(received));
  const ticketMonth = metrics && ordersMonth ? Math.round((received || 0) / Math.max(1, metrics.paid_month)) : 0;
  void ticketMonth;

  return (
    <div className="space-y-5">
      {loadError && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">{loadError}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Clock3} label="Por confirmar" value={metrics ? kz(metrics.pending_amount) : "—"} note={metrics ? `${metrics.pending} encomenda(s) à espera` : "…"} tone="bg-amber-100 text-amber-800" />
        <Kpi icon={ClipboardList} label="Encomendas este mês" value={ordersMonth == null ? "—" : String(ordersMonth)} note="Todas as encomendas registadas" tone="bg-stone-100 text-stone-700" delay={0.05} />
        <Kpi icon={Wallet} label="Recebido este mês" value={kz(receivedShown)} note={metrics ? `${metrics.paid_month} pagamento(s) confirmados` : "…"} tone="bg-emerald-100 text-emerald-800" delay={0.1} />
        <Kpi icon={Bike} label="Entregas em curso" value={deliveries == null ? "—" : String(deliveries)} note="Roque Track em aberto" tone="bg-red-100 text-red-800" delay={0.15} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="min-w-0 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/80 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold tracking-tight">Pagamentos a verificar</h2>
              <p className="text-xs text-stone-500">Aprovam-se aqui mesmo. Sem comprovativo seu, confirmam-se sozinhos 5 minutos depois do envio.</p>
            </div>
            <Link href="/admin/pagamentos" className="inline-flex items-center gap-1 text-xs font-bold text-red-700">Ver todas <ArrowRight className="size-3.5" /></Link>
          </div>
          {msg && <p role="status" className="mt-2 rounded-xl bg-stone-100 p-2.5 text-xs font-semibold">{msg}</p>}
          {!awaiting ? <p className="py-6 text-sm text-stone-500">A carregar…</p>
            : !awaiting.length ? (
              <div className="py-8 text-center">
                <CheckCircle2 aria-hidden className="mx-auto size-8 text-emerald-600" />
                <p className="mt-2 text-sm font-bold">Tudo verificado</p>
                <p className="text-xs text-stone-500">Não há comprovativos à espera.</p>
              </div>
            ) : (
              <ul className="mt-3 space-y-2">
                {awaiting.map((o) => {
                  const autoAt = o.payment_declared_at ? new Date(+new Date(o.payment_declared_at) + 5 * 60_000) : null;
                  return (
                    <li key={o.id} className="rounded-xl border border-stone-200 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold">{o.code} · {kz(o.total)}</p>
                          <p className="truncate text-xs text-stone-500">{o.contact_name} · {PAY_METHOD[o.payment_method] ?? o.payment_method}{o.payment_reference ? ` · Ref. ${o.payment_reference}` : ""}</p>
                          {autoAt && <p className="mt-0.5 text-[11px] font-semibold text-amber-700">Confirma sozinho às {timeFmt.format(autoAt)} se não recusar</p>}
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          {o.payment_proof_url && <a href={o.payment_proof_url} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center rounded-full border border-stone-200 bg-white px-3 text-xs font-bold">Comprovativo</a>}
                          <button disabled={busy === o.id} onClick={() => void approve(o)} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-emerald-600 px-3.5 text-xs font-bold text-white disabled:opacity-50"><CheckCircle2 className="size-3.5" />Aprovar</button>
                          <button disabled={busy === o.id} onClick={() => void reject(o)} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-red-50 px-3 text-xs font-bold text-red-700 ring-1 ring-red-200 disabled:opacity-50"><XCircle className="size-3.5" />Recusar</button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
        </section>

        <div className="min-w-0 space-y-4">
          <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/80 sm:p-5">
            <h2 className="text-base font-extrabold tracking-tight">Recebido nos últimos 6 meses</h2>
            <p className="text-xs text-stone-500">{metrics ? kz(metrics.monthly.reduce((t, m) => t + m.received, 0)) : "—"} no total</p>
            <MiniChart data={metrics?.monthly ?? []} />
          </section>
          <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/80 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold tracking-tight">Visitas ao site</h2>
              <Eye aria-hidden className="size-4 text-stone-400" />
            </div>
            {!visits ? <p className="mt-2 text-sm text-stone-500">A carregar…</p> : (
              <>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {([["Hoje", day], ["7 dias", 7 * day], ["30 dias", 30 * day]] as const).map(([label, ms]) => (
                    <div key={label} className="rounded-xl bg-stone-50 px-1 py-2.5 ring-1 ring-stone-200/60">
                      <p className="text-xl font-extrabold tabular-nums">{visitorsIn(ms)}</p>
                      <p className="text-[10.5px] font-semibold text-stone-500">{label} · {viewsIn(ms)} páginas</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs font-bold text-stone-500">De onde vêm (30 dias)</p>
                {!bySource.length && <p className="mt-1.5 text-xs text-stone-400">Ainda sem visitas registadas — a contagem começou agora.</p>}
                <ul className="mt-1.5 space-y-1.5">
                  {bySource.slice(0, 6).map(([source, n]) => (
                    <li key={source} className="flex items-center gap-2 text-xs">
                      <span className="w-20 shrink-0 font-semibold">{SOURCE_LABELS[source] ?? source}</span>
                      <span className="h-2 min-w-1 rounded-full bg-red-700/85" style={{ width: `${Math.max(4, (n / sourceTotal) * 100)}%` }} />
                      <span className="shrink-0 tabular-nums text-stone-500">{n}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/80 sm:p-5">
            <h2 className="text-base font-extrabold tracking-tight">Caixa da loja física</h2>
            <p className="text-xs text-stone-500">Movimentos registados no assistente este mês</p>
            {!cash ? <p className="mt-2 text-sm text-stone-500">A carregar…</p> : (
              <>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-emerald-50 px-1 py-2.5 ring-1 ring-emerald-200/60"><p className="text-sm font-extrabold tabular-nums text-emerald-800">{kz(cashIn)}</p><p className="text-[10.5px] font-semibold text-emerald-700">Entradas</p></div>
                  <div className="rounded-xl bg-red-50 px-1 py-2.5 ring-1 ring-red-200/60"><p className="text-sm font-extrabold tabular-nums text-red-800">{kz(cashOut)}</p><p className="text-[10.5px] font-semibold text-red-700">Saídas</p></div>
                  <div className="rounded-xl bg-stone-50 px-1 py-2.5 ring-1 ring-stone-200/60"><p className="text-sm font-extrabold tabular-nums">{kz(cashIn - cashOut)}</p><p className="text-[10.5px] font-semibold text-stone-500">Saldo</p></div>
                </div>
                <Link href="/admin/assistente" className="mt-3 flex items-center justify-between gap-2 rounded-xl px-2 py-2 text-sm font-semibold hover:bg-stone-50">
                  <span>Registar venda ou gasto da loja</span><ArrowRight aria-hidden className="size-4 shrink-0 text-stone-400" />
                </Link>
              </>
            )}
          </section>
          <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/80 sm:p-5">
            <h2 className="text-base font-extrabold tracking-tight">Atenção</h2>
            <ul className="mt-2 space-y-1.5 text-sm">
              <li>
                <Link href="/admin/lojas" className="flex items-center justify-between gap-2 rounded-xl px-2 py-2 hover:bg-stone-50">
                  <span className="flex min-w-0 items-center gap-2"><Store aria-hidden className="size-4 shrink-0 text-stone-400" /><span className="truncate">Lojas à espera de aprovação</span></span>
                  <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold">{pendingStores ?? "…"}</span>
                </Link>
              </li>
              <li>
                <Link href="/admin/roque-track" className="flex items-center justify-between gap-2 rounded-xl px-2 py-2 hover:bg-stone-50">
                  <span className="flex min-w-0 items-center gap-2"><Bike aria-hidden className="size-4 shrink-0 text-stone-400" /><span className="truncate">Entregas em curso</span></span>
                  <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold">{deliveries ?? "…"}</span>
                </Link>
              </li>
              <li>
                <Link href="/vendedor/produtos" className="flex items-center justify-between gap-2 rounded-xl px-2 py-2 hover:bg-stone-50">
                  <span className="flex min-w-0 items-center gap-2"><Package aria-hidden className="size-4 shrink-0 text-stone-400" /><span className="truncate">Carregar novo produto</span></span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 text-stone-400" />
                </Link>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  return <AdminShell><Dashboard /></AdminShell>;
}
