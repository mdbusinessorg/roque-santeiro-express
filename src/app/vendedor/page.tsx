"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Eye, MessageCircle, Plus, ShoppingBag, Star, TrendingUp, Users, Wallet, XCircle } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { kz } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { useMyStore } from "@/components/seller/use-my-store";
import { StoreGate } from "@/components/seller/store-gate";
import { StoreAvatar } from "@/components/store/store-avatar";
import { MiniChart } from "@/components/seller/mini-chart";
import { BarPills } from "@/components/seller/bar-pills";
import { DashShell, Panel, CornerLink } from "@/components/seller/dash-shell";
import { StoreProgress, salesGoalKey } from "@/components/seller/store-progress";
import { Modal, ProgressRing, Skeleton, Toast } from "@/components/ui/feedback";
import Link from "@/components/ui/native-link";

type Item = { id: string; name: string; img?: string; n?: number; stock?: number };
type A = {
  series: { d: string; views: number; orders: number; revenue: number }[];
  views: number; visitors: number; carts: number; orders: number; paid_orders: number; revenue: number; net: number; to_ship: number;
  top_viewed: Item[]; top_sold: Item[]; low_stock: Item[];
  products: { active: number; draft: number; out: number };
  reviews: { n: number; avg: number; unanswered: number };
};
type Bal = { available: number; pending: number; to_receive: number; withdrawn: number };
type Row = { id: string; created_at: string; status: string; subtotal: number; orders: { number: number; contact_name: string; payment_status: string } | null; order_items: { name: string; image: string | null }[] };
type Contact = { user_id: string; author_name: string | null };

const ST: Record<string, [string, string]> = { new: ["Nova", "bg-sky-500"], confirmed: ["Confirmada", "bg-sky-500"], preparing: ["Em preparação", "bg-amber-500"], ready: ["Pronta", "bg-amber-500"], shipped: ["Enviada", "bg-violet-500"], in_transit: ["Em trânsito", "bg-violet-500"], delivered: ["Entregue", "bg-emerald-500"], cancelled: ["Cancelada", "bg-red-500"], returned: ["Devolvida", "bg-red-500"] };
const MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const DAYS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const HISTORY_DAYS = 186;

function pct(cur: number, prev: number) { return prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null; }
function Badge({ v }: { v: number | null }) {
  if (v === null) return null;
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${v >= 0 ? "bg-neutral-900 text-white" : "bg-red-100 text-red-700"}`}>{v >= 0 ? "+" : ""}{v}%</span>;
}

export default function SellerHome() {
  const { store } = useMyStore();
  const [tab, setTab] = useState("overview");
  return <SellerOverview key={store.id} tab={tab} setTab={setTab} />;
}

const tabs = [["overview", "Visão geral"], ["pipeline", "Pipeline"], ["contacts", "Contactos"], ["tasks", "Tarefas"]];

function SellerOverview({ tab, setTab }: { tab: string; setTab: (tab: string) => void }) {
  const { profile } = useAuth();
  const { store } = useMyStore();
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<"month" | "week">("month");
  const [a, setA] = useState<A | null>(null);
  const [bal, setBal] = useState<Bal | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [orderHistory, setOrderHistory] = useState<"loading" | "ready" | "error">("loading");
  const [query, setQuery] = useState("");
  const [analyticsError, setAnalyticsError] = useState(false);
  const [goal, setGoal] = useState(0);
  const [goalOpen, setGoalOpen] = useState(false);
  const [goalSaved, setGoalSaved] = useState(false);
  const [goalError, setGoalError] = useState(false);
  const [results, setResults] = useState<{ won: number | null; lost: number | null; messages: number | null }>();
  const [contacts, setContacts] = useState<Contact[] | null>();
  const goalKey = salesGoalKey(store.id);
  useEffect(() => {
    try { setGoal(Number(localStorage.getItem(goalKey)) || 0); } catch {}
  }, [goalKey]);

  useEffect(() => {
    if (!store) return;
    const sb = supabaseBrowser();
    sb.rpc("store_analytics", { p_store: store.id, p_days: HISTORY_DAYS }).then(({ data, error }) => {
      setA(data as A);
      setAnalyticsError(Boolean(error));
    });
    sb.rpc("store_balance", { p_store: store.id }).then(({ data }) => setBal(data as Bal));
    sb.from("sub_orders").select("id,created_at,status,subtotal,orders(number,contact_name,payment_status),order_items(name)").eq("store_id", store.id).order("created_at", { ascending: false }).limit(25).then(({ data, error }) => {
      setRows((data as unknown as Row[]) ?? []);
      setOrderHistory(error ? "error" : "ready");
    });
    const day = new Date(Date.now() + 3600_000).toISOString().slice(0, 10);
    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    void Promise.all([
      sb.from("sub_orders").select("id,orders!inner(payment_status)", { count: "exact", head: true }).eq("store_id", store.id).in("orders.payment_status", ["paid", "partially_refunded"]).not("status", "in", "(cancelled,returned)").gte("created_at", since),
      sb.from("sub_orders").select("id", { count: "exact", head: true }).eq("store_id", store.id).in("status", ["cancelled", "returned"]).gte("created_at", since),
      sb.from("store_messages").select("id", { count: "exact", head: true }).eq("store_id", store.id).eq("sender", "customer").gte("created_at", `${day}T00:00:00+01:00`),
    ]).then(([won, lost, messages]) => setResults({ won: won.count, lost: lost.count, messages: messages.count }));
    sb.from("store_messages").select("user_id,author_name").eq("store_id", store.id).eq("sender", "customer").gte("created_at", `${day}T00:00:00+01:00`).order("created_at", { ascending: false }).limit(50).then(({ data, error }) => {
      const names = new Map<string, Contact>();
      for (const row of (data ?? []) as Contact[]) if (!names.has(row.user_id)) names.set(row.user_id, row);
      setContacts(error ? null : Array.from(names.values()));
    });
  }, [store]);

  const bars = useMemo(() => {
    const s = a?.series ?? [];
    if (mode === "week") return s.slice(-7).map((p) => ({ label: DAYS[new Date(p.d).getUTCDay()], v: Number(p.revenue) }));
    const m = new Map<string, number>();
    s.forEach((p) => { const k = p.d.slice(0, 7); m.set(k, (m.get(k) ?? 0) + Number(p.revenue)); });
    return [...m.entries()].slice(-6).map(([k, v]) => ({ label: MONTHS[Number(k.slice(5, 7)) - 1], v }));
  }, [a, mode]);
  const rev = (a?.series ?? []).slice(-30).map((p) => ({ d: p.d, v: Number(p.revenue) }));
  const revenue = rev.reduce((sum, day) => sum + day.v, 0);
  const progress = a && goal > 0 ? Math.round(100 * revenue / goal) : null;
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
  const needle = normalize(query.trim().replace(/^#/, ""));
  const recent = needle ? rows.filter((row) => normalize([row.orders?.number, row.orders?.contact_name, ...row.order_items.map((item) => item.name)].join(" ")).includes(needle)) : rows.slice(0, 6);
  const s14 = (a?.series ?? []).slice(-14);
  const week = s14.slice(-7).reduce((x, p) => x + Number(p.revenue), 0);
  const prevWeek = s14.slice(0, 7).reduce((x, p) => x + Number(p.revenue), 0);
  const conv = a && a.visitors > 0 ? (a.paid_orders / a.visitors) * 100 : null;
  const first = (profile?.full_name ?? "").split(" ")[0];
  const today = a?.series.at(-1);
  const isToday = today?.d === new Date().toISOString().slice(0, 10);
  const indicators = [
    { label: "Receita paga", value: a ? kz(revenue) : null, period: "Últimos 30 dias", Icon: Wallet, loading: !a && !analyticsError },
    { label: "Encomendas pagas", value: results?.won, period: "Últimos 30 dias", Icon: ShoppingBag, loading: !results },
    { label: "Canceladas ou devolvidas", value: results?.lost, period: "Últimos 30 dias", Icon: XCircle, loading: !results },
    { label: "Visualizações de produtos", value: isToday ? today?.views : null, period: "Hoje · UTC", Icon: Eye, loading: !a && !analyticsError },
    { label: "Mensagens de clientes", value: results?.messages, period: "Hoje · hora de Angola", Icon: MessageCircle, loading: !results },
  ];

  return (
    <div className="pt-2">
      <StoreGate store={store ?? null}>
        {store && (
          <DashShell storeSlug={store.status === "approved" ? store.slug : undefined} pendingOrders={a?.to_ship}>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <h1 className="text-[26px] font-medium leading-tight tracking-tight text-ink sm:text-4xl">Bem-vindo de volta, <span className="text-ink/60">{first || "Roque"}</span></h1>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-900/10 bg-white px-4 text-[13px] font-medium text-ink"><CalendarDays className="h-4 w-4" />{new Date().toLocaleDateString("pt-AO", { dateStyle: "medium", timeZone: "Africa/Luanda" })}</span>
                <Link href="/vendedor/produtos/novo" aria-label="Adicionar produto" className="fixed bottom-24 right-4 z-30 grid h-12 w-12 place-items-center rounded-full bg-neutral-950 text-white shadow-lg md:static md:inline-flex md:h-10 md:w-auto md:gap-1.5 md:px-4 md:text-[13px] md:font-semibold"><Plus className="h-5 w-5" /><span className="hidden md:inline">Adicionar produto</span></Link>
              </div>
            </div>

            <nav aria-label="Vistas do painel" className="glass flex flex-wrap gap-1 rounded-2xl p-1">
              {tabs.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`rounded-xl px-3 py-2 text-sm font-semibold ${tab === id ? "bg-neutral-950 text-white" : "text-ink hover:bg-mist"}`}>{label}</button>)}
            </nav>
            {tab === "contacts" && <Panel title="Contactos" subtitle="Conversas de clientes da loja em gestão" action={<CornerLink href="/vendedor/mensagens" label="Abrir mensagens" />}>
              <p className="mb-2 text-sm text-ink/70">Contactos nas últimas 50 mensagens recebidas hoje (hora de Angola)</p>
              {contacts === undefined ? <Skeleton className="h-20" /> : contacts === null ? <p>Não foi possível carregar os contactos.</p> : contacts.length ?
                <ul className="space-y-2 text-sm">{contacts.map((contact) => <li key={contact.user_id} className="rounded-xl bg-mist p-2">{contact.author_name || "Cliente"}</li>)}</ul>
                : <p>Nenhum contacto hoje.</p>}
              <Link href="/vendedor/mensagens" className="mt-3 inline-block text-sm font-semibold underline">Abrir caixa de mensagens</Link>
            </Panel>}
            {tab === "tasks" && <Panel title="Tarefas da loja" subtitle="Acções que precisam de atenção">
              {a ? <ul className="space-y-2 text-sm">
                <li><Link href="/vendedor/encomendas" className="font-semibold underline">{a.to_ship} encomenda(s) paga(s) por enviar</Link></li>
                <li><Link href="/vendedor/produtos" className="font-semibold underline">{a.products.out} produto(s) sem stock</Link></li>
                <li><Link href="/vendedor/avaliacoes" className="font-semibold underline">{a.reviews.unanswered} avaliação(ões) por responder</Link></li>
              </ul> : analyticsError ? <p>Não foi possível carregar as tarefas.</p> : <Skeleton className="h-20" />}
            </Panel>}
            <div hidden={tab !== "overview"} className="space-y-4">
            <StoreProgress goal={goal} />
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {indicators.map(({ label, value, period, Icon, loading }) => (
                <motion.div key={label} whileHover={reduce ? undefined : { y: -4 }}>
                  <Panel title={label} subtitle={period} action={<span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold/20"><Icon className="size-4" aria-hidden="true" /></span>}>
                    {loading ? <Skeleton className="h-8 w-16" /> : <p className="text-2xl font-semibold tabular-nums">{value ?? "—"}</p>}
                  </Panel>
                </motion.div>
              ))}
              <Panel title="Meta de vendas" subtitle="Últimos 30 dias">
                <div className="flex items-center gap-3">
                  <ProgressRing value={progress} label="Progresso da meta" />
                  <div>
                    <p className="text-sm">{goal ? kz(goal) : "Sem meta definida"}</p>
                    <button type="button" className="text-sm font-semibold underline" onClick={() => { setGoalError(false); setGoalOpen(true); }}>{goal ? "Editar meta" : "Definir meta"}</button>
                  </div>
                </div>
              </Panel>
              <Modal open={goalOpen} onClose={() => setGoalOpen(false)} title={`Meta de vendas de ${store.name}`}>
                <p className="mt-1 text-sm text-ink/70">A meta fica guardada neste dispositivo.</p>
                <form className="mt-4 space-y-3" onSubmit={(event) => {
                  event.preventDefault();
                  const value = Number(new FormData(event.currentTarget).get("goal"));
                  try { localStorage.setItem(goalKey, String(value)); }
                  catch { setGoalError(true); return; }
                  setGoal(value);
                  setGoalSaved(true);
                  setGoalOpen(false);
                }}>
                  <label className="block text-sm font-semibold">Valor em Kz<input key={goal} name="goal" type="number" min={0} max={1e12} defaultValue={goal || ""} required className="input mt-1" /></label>
                  {goalError && <p role="alert" className="text-sm text-red-700">Não foi possível guardar a meta neste dispositivo.</p>}
                  <div className="flex justify-end gap-2"><button type="button" className="px-3 text-sm font-semibold" onClick={() => setGoalOpen(false)}>Cancelar</button><button className="btn-primary">Guardar meta</button></div>
                </form>
              </Modal>
            </div>
            {goalSaved && <Toast onClose={() => setGoalSaved(false)}>Meta actualizada.</Toast>}

            <div className="grid gap-4 lg:grid-cols-[1fr_1.55fr_1fr]">
              <div className="flex flex-col gap-4">
                <Panel title="Saldo da loja" subtitle="Total a receber" action={<CornerLink href="/vendedor/carteira" label="Carteira" />}>
                  <div className="relative overflow-hidden rounded-[22px] bg-neutral-950 p-5 text-white">
                    <div className="absolute -right-10 -top-12 h-36 w-36 rounded-full bg-gold/25 blur-2xl" />
                    <div className="relative flex items-center justify-between"><span className="flex items-center gap-2"><StoreAvatar store={store} size={28} /><b className="gold-text text-sm tracking-wide">{store.name}</b></span><svg viewBox="0 0 24 24" className="h-5 w-5 text-white/70" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M8.5 16.5a6 6 0 0 0 0-9M12 19a9.5 9.5 0 0 0 0-14M15.5 21.5a13 13 0 0 0 0-19" /></svg></div>
                    <p className="relative mt-4 text-xs text-white/60">Conta contabilística</p>
                    <p className="relative text-[28px] font-semibold tracking-tight">{bal ? kz(bal.to_receive ?? 0) : "…"}</p>
                    <div className="relative mt-3 flex justify-between text-[11px] text-white/70"><span>Disponível {bal ? kz(bal.available) : "…"}</span><span>Comissão {store.commission_rate ?? 5}%</span></div>
                  </div>
                </Panel>
                <Panel>
                  <p className="text-xs text-ink/55">Vendas desta semana</p>
                  <div className="mt-1 flex items-center justify-between gap-2"><p className="text-[26px] font-semibold tracking-tight">{a ? kz(week) : "—"}</p><Badge v={pct(week, prevWeek)} /></div>
                </Panel>
              </div>

              <Panel title={<span className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-full bg-slate-900/10"><TrendingUp className="h-4 w-4" /></span>Receita de vendas</span>}
                action={<div className="flex items-center gap-2"><div className="flex rounded-full border border-slate-900/10 bg-black/25 p-1 text-[12px] font-medium">{(["week", "month"] as const).map((m) => <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1.5 transition ${mode === m ? "bg-neutral-950 text-white" : "text-ink/55"}`}>{m === "week" ? "Semanal" : "Mensal"}</button>)}</div><CornerLink href="#estatisticas" label="Estatísticas" /></div>}>
                {a ? <BarPills data={bars} format={kz} /> : analyticsError ? <p role="status" className="py-6 text-sm text-ink/70">As estatísticas não estão disponíveis.</p> : <Skeleton className="h-56" />}
              </Panel>

              <div className="flex flex-col gap-4">
                <Panel title="Vendas pagas" subtitle="Últimos 30 dias" action={<CornerLink href="/vendedor/encomendas" label="Encomendas" />} className="overflow-hidden">
                  <p className="text-center text-xs text-ink/50">Total vendido</p>
                  <p className="text-center text-[28px] font-semibold tracking-tight">{a ? kz(revenue) : "—"}</p>
                  <div className="-mx-5 -mb-5 mt-2">{a ? <MiniChart data={rev} color="#b9780a" fill="rgba(242,178,27,0.18)" height={120} /> : !analyticsError && <div className="skeleton h-28" />}</div>
                </Panel>
                <Panel title="Conversão" subtitle={`Encomendas pagas por visitante · últimos ${HISTORY_DAYS} dias`} action={<span className="grid h-10 w-10 place-items-center rounded-full bg-slate-900/10"><Users className="h-4 w-4" /></span>}>
                  <div className="flex items-center gap-2"><p className="text-[30px] font-semibold tracking-tight">{conv === null ? "—" : <>{conv.toFixed(1)}<span className="text-ink/40">%</span></>}</p></div>
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-[20px] bg-slate-50 p-3 text-center text-[11px] text-ink/55">
                    <div><b className="block text-base text-ink">{a?.visitors ?? "…"}</b>visitantes</div>
                    <div><b className="block text-base text-ink">{a?.orders ?? "…"}</b>encomendas</div>
                    <div><b className="flex items-center justify-center gap-0.5 text-base text-ink">{a && a.reviews.n ? Number(a.reviews.avg).toFixed(1) : "—"}<Star className="h-3.5 w-3.5 fill-gold text-gold" /></b>{a?.reviews.n ?? 0} aval.</div>
                  </div>
                </Panel>
              </div>
            </div>

            </div>
            <div hidden={tab !== "overview" && tab !== "pipeline"} id="estatisticas">
            <div className="mt-4 grid gap-4 lg:grid-cols-[2.55fr_1fr]">
              <Panel title="Histórico de encomendas" subtitle="Encomendas recentes da loja" action={<CornerLink href="/vendedor/encomendas" label="Encomendas" />}>
                <input type="search" aria-label="Pesquisar nas últimas 25 encomendas" placeholder="Número, cliente ou produto" value={query} onChange={(event) => setQuery(event.target.value)} className="input mb-3" />
                {orderHistory === "loading" && <Skeleton className="h-28" />}
                {orderHistory === "error" && <p role="alert" className="py-6 text-center text-sm text-ink/70">Não foi possível carregar as encomendas.</p>}
                {orderHistory === "ready" && recent.length === 0 && <p className="py-6 text-center text-sm text-ink/70">{needle ? "Nenhuma das últimas 25 encomendas corresponde à pesquisa." : "Ainda sem encomendas."}</p>}
                {recent.length > 0 && (
                  <div className="-mx-2 overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-[13px]">
                      <thead className="text-[11px] text-ink/45"><tr><th className="px-2 py-2 font-medium">Produto</th><th className="px-2 font-medium">Data</th><th className="px-2 font-medium">Hora</th><th className="px-2 font-medium">Estado</th><th className="px-2 text-right font-medium">Valor</th></tr></thead>
                      <tbody>
                        {recent.map((r, i) => {
                          const d = new Date(r.created_at); const st = ST[r.status] ?? [r.status, "bg-neutral-900/40"];
                          return (
                            <tr key={r.id} className={i % 2 ? "bg-slate-50" : ""}>
                              <td className="rounded-l-2xl px-2 py-2.5"><p className="max-w-[200px] truncate font-medium">{r.order_items?.[0]?.name ?? "Encomenda"}</p><p className="text-[11px] text-ink/45">#{r.orders?.number} · {r.orders?.contact_name}</p></td>
                              <td className="px-2">{d.toLocaleDateString("pt-AO", { day: "2-digit", month: "short", year: "numeric" })}</td>
                              <td className="px-2">{d.toLocaleTimeString("pt-AO", { hour: "2-digit", minute: "2-digit" })}</td>
                              <td className="px-2"><span className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/10 bg-white px-2 py-0.5"><span className={`h-1.5 w-1.5 rounded-full ${st[1]}`} />{st[0]}</span></td>
                              <td className="rounded-r-2xl px-2 text-right font-semibold">{kz(r.subtotal)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
              {tab === "pipeline" ? <Panel title="Etapas das encomendas" subtitle="Últimas 25 encomendas" action={<CornerLink href="/vendedor/encomendas" label="Gerir encomendas" />}>
                <ul className="space-y-2 text-sm">
                  {Object.entries(ST).map(([key, [label, colour]]) => <li key={key} className="flex items-center gap-2">
                    <span aria-hidden="true" className={`size-2 rounded-full ${colour}`} />{label}
                    <span className="ml-auto tabular-nums">{orderHistory === "ready" ? rows.filter((row) => row.status === key).length : "—"}</span>
                  </li>)}
                </ul>
              </Panel> : <Panel title="Produtos" subtitle={a ? `${a.products.active} activos · ${a.products.out} esgotados` : "…"} action={<CornerLink href="/vendedor/produtos" label="Produtos" />}>
                <p className="text-xs text-ink/50">Mais vistos</p>
                <div className="mt-2 flex items-center">
                  {(a?.top_viewed.length ? a.top_viewed : a?.top_sold ?? []).slice(0, 4).map((x, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={x.id} src={x.img} alt={x.name} title={x.name} className="h-12 w-12 rounded-full border-2 border-white bg-white object-contain p-1 shadow-sm" style={{ marginLeft: i ? -10 : 0 }} />
                  ))}
                  <a href="/vendedor/produtos" className="-ml-2 grid h-12 w-12 place-items-center rounded-full border-2 border-white bg-neutral-950 text-sm font-bold text-gold">+{a?.products.active ?? 0}</a>
                </div>
                {a && a.low_stock.length > 0 && <p className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-[12px] text-amber-900">{a.low_stock.length} produto(s) com stock baixo</p>}
                {a && a.to_ship > 0 && <a href="/vendedor/encomendas" className="mt-2 block rounded-2xl bg-sky-50 px-3 py-2 text-[12px] text-sky-900">{a.to_ship} encomenda(s) por enviar →</a>}
              </Panel>}
            </div>
            </div>
          </DashShell>
        )}
      </StoreGate>
    </div>
  );
}
