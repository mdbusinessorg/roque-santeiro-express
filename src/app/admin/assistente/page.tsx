"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, RefreshCw } from "lucide-react";
import Link from "@/components/ui/native-link";
import { AdminShell } from "@/components/admin/admin-shell";
import { adminAssistantRequest } from "@/components/admin/assistant-link";
import { actionLabels, movementActions, movementLabels, movementRoutes, type Movement, type MovementFeed } from "@/lib/admin-assistant";
import { slotDate } from "@/lib/services";
import { sendServerPurchase } from "@/lib/tracking";
import { kz } from "@/lib/utils";

const CASH_LABELS: Record<string, string> = { sale: "Venda na loja física", income: "Entrada de dinheiro", expense: "Gasto / despesa", purchase: "Compra de stock" };

type Proposal = { item: Movement; action: string };
const status: Record<string, string> = { pending: "Pendente", awaiting_confirmation: "A verificar", paid: "Pago", confirmed: "Confirmada", cancelled: "Cancelada", approved: "Aprovada", rejected: "Rejeitada", info_requested: "Informação pedida", active: "Activo", published: "Publicada", suspended: "Suspenso", hidden: "Oculta", failed: "Falhou", refunded: "Reembolsado", partially_refunded: "Reembolso parcial" };

function Workspace() {
  const [feed, setFeed] = useState<(MovementFeed & { summary: string }) | null>(null);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [cashProposal, setCashProposal] = useState<{ kind: string; amount: number; note: string } | null>(null);
  const [command, setCommand] = useState("");
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState("");
  const [messageUrl, setMessageUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);

  const load = useCallback(async (before?: Movement) => {
    const query = before ? "?" + new URLSearchParams({ before: before.created_at, kind: before.kind, id: before.id }) : "";
    const data = await adminAssistantRequest(query) as MovementFeed & { summary: string };
    setMore(data.items.length > 50);
    const items = data.items.slice(0, 50);
    setFeed(previous => before && previous ? { ...previous, items: [...previous.items, ...items] } : { ...data, items });
  }, []);
  useEffect(() => { void load().catch(error => setFeedback(error.message)); }, [load]);

  function choose(next: Proposal) {
    setNote(""); setFeedback(""); setMessageUrl(""); setProposal(next); setCashProposal(null);
  }

  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setFeedback(""); setMessageUrl("");
    try { await fn(); } catch (error) { setFeedback(error instanceof Error ? error.message : "Não foi possível concluir o pedido."); }
    finally { setBusy(false); }
  }

  async function approve() {
    if (!proposal) return;
    const { action, item } = proposal;
    await run(async () => {
      const { url } = await adminAssistantRequest("", { type: "approve", action, id: item.id, note });
      if (action === "payment") void sendServerPurchase(item.id);
      setProposal(null);
      if (url) { setMessageUrl(url); setFeedback("Rascunho aprovado. Abra o WhatsApp para rever e enviar."); }
      else { setFeedback("Acção aprovada e registada."); await load(); }
    });
  }

  const unread = Object.values(feed?.counts ?? {}).reduce((a, b) => a + b, 0);
  return <div className="mx-auto max-w-4xl space-y-4 pb-10">
    <header className="rounded-[1.4rem] bg-neutral-950 p-5 text-white sm:p-7">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold"><Bell className="size-4" aria-hidden /> Área privada</p>
      <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Assistente da Roque</h2>
      <p className="mt-2 text-sm text-white/75">Acompanhe a actividade e reveja propostas. Nada é executado sem a sua aprovação.</p>
    </header>
    <section className="card space-y-3 p-4">
      <form onSubmit={e => { e.preventDefault(); void run(async () => {
        setProposal(null); setCashProposal(null);
        const result = await adminAssistantRequest("", { type: "propose", command });
        if (result.proposal) { choose(result.proposal); return; }
        const cash = await adminAssistantRequest("", { type: "cash_propose", command });
        if (cash.cash) { setCashProposal(cash.cash); setFeedback(""); }
        else setFeedback("Não encontrei uma acção única nem um movimento de caixa. Exemplos: «Confirma a marcação da Ana» ou «Vendi 2 camisolas por 25000».");
      }); }}>
        <label className="label" htmlFor="admin-command">Pedir uma proposta ou registar movimento da loja física</label>
        <div className="flex flex-wrap gap-2"><input id="admin-command" className="input min-w-0 flex-1" value={command} maxLength={300} required onChange={e => setCommand(e.target.value)} placeholder="Confirma a marcação da Ana — ou — vendi 2 camisolas por 25000" /><button disabled={busy} className="btn-primary min-h-11">Preparar</button></div>
      </form>
      <div aria-live="polite" className={feedback ? "rounded-xl bg-neutral-100 p-3 text-sm" : ""}>{feedback}{messageUrl && <a href={messageUrl} target="_blank" rel="noreferrer" className="btn-ghost ml-2 min-h-11">Abrir WhatsApp</a>}</div>
      {proposal && <div className="space-y-2 rounded-xl border border-line bg-amber-50 p-3">
        <h3 className="font-bold">{actionLabels[proposal.action]}</h3>
        <p className="text-sm">{proposal.item.title}{proposal.item.detail ? ` · ${proposal.item.detail}` : ""}</p>
        {proposal.action === "payment" && <p className="text-sm">Aprove só depois de verificar o pagamento no banco. <Link href="/admin/pagamentos" className="font-bold underline">Ver comprovativo</Link></p>}
        {proposal.action === "store_reject" && <label className="block"><span className="label">Motivo da rejeição</span><textarea className="input" value={note} maxLength={500} onChange={e => setNote(e.target.value)} /></label>}
        <div className="flex gap-2"><button type="button" disabled={busy || (proposal.action === "store_reject" && !note.trim())} onClick={() => void approve()} className="btn-primary min-h-11">Aprovar</button><button type="button" disabled={busy} onClick={() => setProposal(null)} className="btn-ghost min-h-11">Descartar</button></div>
      </div>}
      {cashProposal && <div className="space-y-2 rounded-xl border border-line bg-emerald-50 p-3">
        <h3 className="font-bold">Registar no caixa da loja física</h3>
        <p className="text-sm"><b>{CASH_LABELS[cashProposal.kind]}</b> · <b className="tabular-nums">{kz(cashProposal.amount)}</b></p>
        <p className="text-sm text-ink/70">{cashProposal.note}</p>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => void run(async () => {
            await adminAssistantRequest("", { type: "cash_record", kind: cashProposal.kind, amount: cashProposal.amount, note: cashProposal.note });
            setFeedback(`Registado: ${CASH_LABELS[cashProposal.kind].toLowerCase()} de ${kz(cashProposal.amount)}.`);
            setCashProposal(null); setCommand("");
          })} className="btn-primary min-h-11">Registar</button>
          <button type="button" disabled={busy} onClick={() => setCashProposal(null)} className="btn-ghost min-h-11">Descartar</button>
        </div>
      </div>}
    </section>
    <section className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-bold">Movimentos {unread > 0 && <span className="rounded-full bg-red-100 px-2 py-1 text-xs text-red-900">{unread} novos</span>}</h3>
        <button type="button" disabled={busy} className="btn-ghost min-h-11" onClick={() => void run(() => load())}><RefreshCw className="size-4" aria-hidden />Actualizar</button>
      </div>
      <p className="text-sm text-ink/70">{feed?.summary ?? "A consultar actividade…"}</p>
      {unread > 0 && feed && <button type="button" disabled={busy} className="btn-ghost min-h-11" onClick={() => void run(async () => { await adminAssistantRequest("", { type: "seen", checked: feed.checked }); await load(); })}>Marcar como lidos</button>}
      <ul className="divide-y divide-line">
        {feed?.items.map(item => <li key={item.kind + item.id} className="space-y-2 py-3">
          <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink/70"><span className="rounded-full bg-neutral-100 px-2 py-1">{movementLabels[item.kind]}</span>{item.unread && <span className="text-red-800">Novo</span>}<time dateTime={item.created_at}>{slotDate(item.created_at)}</time></p>
          <Link href={movementRoutes[item.kind]} className="font-bold hover:underline">{item.title}</Link>
          <p className="text-sm text-ink/70">{[item.detail, status[item.status]].filter(Boolean).join(" · ")}</p>
          <div className="flex flex-wrap gap-2">{movementActions(item).map(action => <button key={action} type="button" disabled={busy} className="btn-ghost min-h-11" onClick={() => { choose({ item, action }); document.getElementById("admin-command")?.scrollIntoView({ block: "center" }); }}>{actionLabels[action]}</button>)}</div>
        </li>)}
      </ul>
      {more && feed && <button type="button" disabled={busy} className="btn-ghost min-h-11" onClick={() => void run(() => load(feed.items.at(-1)))}>Carregar anteriores</button>}
      {feed && !feed.items.length && <p className="text-sm text-ink/70">Sem actividade registada.</p>}
    </section>
  </div>;
}

export default function AdminAssistant() {
  return <AdminShell roqueOnly><Workspace /></AdminShell>;
}
