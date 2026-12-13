"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "@/components/ui/native-link";
import { useSearchParams } from "next/navigation";
import { Check, Clock, Copy, Loader2, Star, Upload } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabaseBrowser, uploadMedia } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { PAYMENT_INFO, PAYMENT_REFERENCE, PAY_METHOD, PAY_STATUS, kz } from "@/lib/utils";
import { QRCode } from "@/components/effects/qr-code";
import { SubOrderCard, type SubOrder } from "@/components/account/sub-order-card";
import { Celebration } from "@/components/account/celebration";
import { PaymentProcessing } from "@/components/account/payment-processing";
import { ReviewForm } from "@/components/reviews/review-form";
import { RecoRail } from "@/components/recs/reco-rail";
import { sendServerPurchase, track } from "@/lib/tracking";
import { BankTransfer, TRANSFER_IBAN } from "@/components/store/bank-transfer";
import { useDraftFiles, useDraftState } from "@/lib/form-draft";

type Order = {
  id: string; number: number; total: number; subtotal: number; shipping_total: number; payment_status: string; payment_method: string;
  payment_reference: string | null; contact_name: string; contact_phone: string; address: Record<string, string>; created_at: string; sub_orders: SubOrder[];
};
type Pay = { iban?: string; beneficiary?: string; multicaixa_express_phone?: string };

export default function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = useSearchParams().get("nova") === "1";
  const { user, loading } = useAuth();
  const [o, setO] = useState<Order | null | undefined>();
  const [pay, setPay] = useState<Pay>({});
  const [ref, setRef, clearRef] = useDraftState(`proof.${id}.reference`, "");
  const proofDraft = useDraftFiles(`proof.${id}.file`);
  const [file] = proofDraft.files;
  const proofLock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [writing, setWriting] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabaseBrowser();
    const [{ data }, { data: s }] = await Promise.all([
      sb.from("orders").select("*, sub_orders(*, stores(name,slug,whatsapp), order_items(*), sub_order_events(id,status,note,created_at))").eq("id", id).maybeSingle(),
      sb.from("settings").select("value").eq("key", "payment").maybeSingle(),
    ]);
    setO(data as Order | null); setPay((s?.value as Pay) ?? {});
    const ids = ((data as Order | null)?.sub_orders ?? []).flatMap((x) => x.order_items.map((i) => i.id));
    if (ids.length) { const { data: r } = await sb.from("reviews").select("order_item_id").in("order_item_id", ids); setReviewed(new Set((r ?? []).map((x) => x.order_item_id as string))); }
  }, [id]);
  useEffect(() => { if (!loading) { if (user) load(); else setO(null); } }, [loading, user, load]);
  useEffect(() => {
    if (!user) return;
    const sb = supabaseBrowser();
    const ch = sb.channel(`order-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "sub_orders", filter: `order_id=eq.${id}` }, () => load())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "sub_order_events" }, () => load())
      .subscribe();
    const poll = setInterval(load, 60000);
    return () => { sb.removeChannel(ch); clearInterval(poll); };
  }, [id, user, load]);
  useEffect(() => {
    if (o?.payment_status !== "paid") return;
    const key = `rse_purchase_${o.id}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    const items = o.sub_orders.flatMap((x) => x.order_items);
    track("Purchase", { value: Number(o.total), currency: "AOA", content_type: "product", content_ids: items.map((i) => i.product_id), num_items: items.reduce((a, i) => a + i.quantity, 0) }, `purchase_${o.id}`);
    void sendServerPurchase(o.id);
  }, [o]);

  async function sendProof(e: React.FormEvent) {
    e.preventDefault();
    if (proofLock.current || !proofDraft.ready) return;
    proofLock.current = true; setBusy(true); setMsg(null);
    try {
      const url = file ? await uploadMedia(file, "comprovativos", { allowPdf: true }) : null;
      track("AddPaymentInfo", { value: Number(o?.total ?? 0), currency: "AOA", payment_type: o?.payment_method });
      const { error } = await supabaseBrowser().rpc("submit_payment_proof", { p_order: id, p_reference: ref.trim(), p_proof_url: url });
      if (error) throw error;
      setRef(""); clearRef(); await proofDraft.clear();
      setMsg("Comprovativo enviado. Vamos verificar o pagamento."); await load();
    } catch (err) { setMsg(rpcError(err as { message?: string })); }
    finally { proofLock.current = false; setBusy(false); }
  }
  async function confirm(sub: string) {
    const { error } = await supabaseBrowser().rpc("confirm_received", { p_sub: sub });
    if (error) setMsg(rpcError(error)); else load();
  }

  async function copyReference() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(PAYMENT_REFERENCE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopyError(true);
    }
  }

  if (loading || o === undefined) return <div className="skeleton mt-6 h-72" />;
  if (!o) return <div className="card mt-6 p-8 text-center">Encomenda não encontrada. <Link href="/entrar" className="text-brand-600">Entrar</Link></div>;
  const canPay = ["pending", "failed"].includes(o.payment_status) && o.payment_method !== "cash_on_delivery";

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-5 md:pb-0">
      <header className="card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div><h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Encomenda #{o.number}</h1><p className="mt-1 text-xs text-ink/65">{new Date(o.created_at).toLocaleString("pt-AO")} · {PAY_METHOD[o.payment_method]}</p></div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${o.payment_status === "paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>{PAY_STATUS[o.payment_status]}</span>
      </header>
      {o.payment_status === "paid" && (isNew || o.sub_orders.every((x) => ["new", "confirmed"].includes(x.status))) && (
        <Celebration number={o.number} total={o.total} items={o.sub_orders.reduce((a, x) => a + x.order_items.reduce((b, i) => b + i.quantity, 0), 0)} eta={o.sub_orders.map((x) => x.estimated_delivery).filter(Boolean).sort().pop()} />
      )}
      {o.payment_status !== "paid" && o.payment_status !== "awaiting_confirmation" && isNew && (
        <div className="card border-amber-200 bg-amber-50 p-5">
          <Clock className="h-7 w-7 text-amber-600" />
          <p className="mt-2 text-base font-extrabold">Encomenda registada{canPay ? " — pagamento pendente" : ""}</p>
          <p className="mt-1 text-sm text-ink/75">{canPay ? "A compra só fica confirmada depois de validarmos o pagamento. Siga as instruções abaixo." : "Pagamento na entrega: o vendedor vai preparar a encomenda."}</p>
        </div>
      )}
      {canPay && (
        <section aria-labelledby="payment-heading" className="card space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 id="payment-heading" className="text-lg font-extrabold">Como pagar</h2>
            <p className="text-lg font-extrabold tabular-nums">{kz(o.total)}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <div className="min-w-0 space-y-4 text-sm">
              {PAYMENT_INFO[o.payment_method] ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-line bg-mist/70 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={PAYMENT_INFO[o.payment_method].logo} alt={PAY_METHOD[o.payment_method]} className="h-8 w-auto max-w-[110px] rounded-xl bg-white object-contain p-1 ring-1 ring-slate-200" />
                    <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-ink/65">Referência de pagamento</p>
                        <p className="select-all text-xl font-extrabold tracking-wide tabular-nums text-ink">{PAYMENT_REFERENCE}</p>
                      </div>
                      <button type="button" onClick={copyReference} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-3 text-xs font-bold text-white hover:bg-neutral-800">
                        {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}<span aria-live="polite">{copied ? "Copiado" : "Copiar"}</span>
                      </button>
                    </div>
                    {copyError && <p role="alert" className="mt-2 text-xs text-red-800">Selecione a referência para a copiar manualmente.</p>}
                  </div>
                  <ol className="space-y-2 text-sm leading-relaxed text-ink/80">
                    {PAYMENT_INFO[o.payment_method].steps.map((st, i) => <li key={i} className="flex gap-2.5"><span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-mist text-xs font-bold text-ink">{i + 1}</span><span>{st}</span></li>)}
                  </ol>
                  {o.payment_method === "multicaixa_express" && <p className="text-xs text-ink/70">Conta Multicaixa: <b>{pay.multicaixa_express_phone || "o número indicado pelo nosso apoio"}</b>{pay.beneficiary ? ` (${pay.beneficiary})` : ""}.</p>}
                </div>
              ) : o.payment_method === "transfer"
                ? <BankTransfer orderNumber={o.number} />
                : <p>Pagamento na entrega: pague ao vendedor no momento da recepção.</p>}
            </div>
            <figure className="flex flex-col items-center justify-self-center gap-2 rounded-2xl border border-line bg-white p-4 sm:justify-self-end">
              <QRCode value={`RSE${o.number}|${o.total}|${o.payment_method === "transfer" ? TRANSFER_IBAN : (pay.iban ?? "")}`} size={140} />
              <figcaption className="text-center text-xs text-ink/65">Código QR · Ref. RSE{o.number}</figcaption>
            </figure>
          </div>
          <form onSubmit={sendProof} className="space-y-3 border-t border-line pt-4">
            <div><h3 className="font-bold">Comprovativo de pagamento</h3><p className="mt-1 text-sm text-ink/70">Depois de pagar, indique o número da transacção para a nossa equipa verificar o pagamento.</p></div>
            <label htmlFor="transaction-reference" className="block text-sm font-semibold">Referência ou n.º da transacção</label>
            <input id="transaction-reference" required value={ref} onChange={(e) => setRef(e.target.value)} className="input" />
            <label className="btn-ghost min-h-11 w-full min-w-0 cursor-pointer focus-within:ring-2 focus-within:ring-neutral-900"><Upload aria-hidden="true" className="size-4 shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{file ? file.name : "Anexar comprovativo (foto ou PDF)"}</span><input disabled={busy} type="file" accept="image/*,application/pdf" aria-label="Anexar comprovativo (foto ou PDF)" className="sr-only" onChange={(e) => { void proofDraft.replace(Array.from(e.target.files ?? [])); e.target.value = ""; }} /></label>
            {file && <button type="button" disabled={busy} className="text-sm underline" onClick={() => void proofDraft.clear()}>Remover comprovativo</button>}
            {proofDraft.error && <p role="alert" className="text-sm text-red-700">{proofDraft.error}</p>}
            <button disabled={busy || !proofDraft.ready} className="btn-primary min-h-11 w-full">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Enviar comprovativo</button>
          </form>
        </section>
      )}
      {o.payment_status === "awaiting_confirmation" && <PaymentProcessing number={o.number} total={o.total} reference={o.payment_reference} />}
      {msg && <p className="rounded-2xl bg-brand-50 p-3 text-sm text-brand-900">{msg}</p>}
      <section id="acompanhar" aria-labelledby="tracking-heading" className="scroll-mt-[calc(10rem+env(safe-area-inset-top))] space-y-3 md:scroll-mt-32">
        <h2 id="tracking-heading" className="px-1 text-lg font-extrabold">Acompanhar encomenda</h2>
        {o.sub_orders.map((s) => <SubOrderCard key={s.id} s={s} onConfirm={confirm} createdAt={o.created_at} />)}
      </section>
      {o.sub_orders.some((x) => x.status === "delivered") && (
        <div id="avaliar" className="card scroll-mt-[calc(10rem+env(safe-area-inset-top))] p-4 md:scroll-mt-32">
          <p className="flex items-center gap-2 font-bold"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />Avaliar produtos recebidos</p>
          {o.sub_orders.filter((x) => x.status === "delivered").flatMap((x) => x.order_items).map((i) => (
            <div key={i.id} className="mt-3 border-t border-line pt-3">
              <div className="flex items-center justify-between gap-2"><p className="line-clamp-1 text-sm">{i.name}</p>
                {reviewed.has(i.id) ? <span className="text-xs font-semibold text-emerald-600">Avaliado</span> : writing !== i.id && <button onClick={() => setWriting(i.id)} className="text-sm font-semibold text-brand-600">Avaliar</button>}</div>
              {writing === i.id && <ReviewForm itemId={i.id} name={i.name} onDone={() => { setWriting(null); setReviewed(new Set([...reviewed, i.id])); }} />}
            </div>
          ))}
        </div>
      )}
      <section aria-labelledby="summary-heading" className="card space-y-3 p-4 sm:p-5">
        <h2 id="summary-heading" className="text-lg font-extrabold">Resumo da encomenda</h2>
        <dl className="space-y-2 text-sm tabular-nums">
          <div className="flex justify-between gap-2"><dt className="text-ink/70">Produtos</dt><dd>{kz(o.subtotal)}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-ink/70">Portes</dt><dd>{kz(o.shipping_total)}</dd></div>
          <div className="flex justify-between gap-2 border-t border-line pt-3 text-base font-extrabold"><dt>Total</dt><dd>{kz(o.total)}</dd></div>
        </dl>
        <div className="space-y-1 border-t border-line pt-3 text-sm">
          <p className="font-semibold">Dados de entrega</p>
          <p className="break-words text-ink/70">{o.contact_name} · {o.contact_phone}</p>
          <p className="break-words text-ink/70">{[o.address?.street, o.address?.city, o.address?.province].filter(Boolean).join(", ")}</p>
        </div>
      </section>
      {o.payment_status === "paid" && <RecoRail kind="bought_together" productId={o.sub_orders[0]?.order_items[0]?.product_id} exclude={o.sub_orders.flatMap((x) => x.order_items.map((i) => i.product_id ?? ""))} title="Complete a sua compra" subtitle="Produtos que combinam com o que comprou" />}
    </div>
  );
}
