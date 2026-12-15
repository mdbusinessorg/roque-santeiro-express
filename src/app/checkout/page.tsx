"use client";

import { track } from "@/lib/tracking";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/ui/native-link";
import { SlideCommit } from "@/components/effects/slide-commit";
import { WhatsAppPurchase } from "@/components/store/whatsapp-purchase";
import { PaymentInstructions } from "@/components/store/payment-instructions";
import { attributeOrder } from "@/components/partners/ref-capture";
import { useRouter } from "next/navigation";
import { Check, Landmark, Loader2, Lock, ShieldCheck, Store } from "lucide-react";
import { useCart } from "@/lib/cart/cart";
import { useAuth } from "@/lib/auth";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { DELIVERY, DELIVERY_HINT, PAY_METHOD, PROVINCES, kz } from "@/lib/utils";
import { PAYMENT_LOGOS, PAYMENT_METHODS, paymentDestination, paymentSettings } from "@/lib/payment-details";

type ShippingFees = { rse?: number; seller?: number; pickup?: number; zones?: Record<string, number> };
type StoreInfo = { id: string; delivery_methods: string[] };
const EMPTY_CONTACT = { name: "", phone: "", province: "Luanda", city: "", street: "", ref: "", notes: "" };
type Draft = { contact?: typeof EMPTY_CONTACT; delivery?: Record<string, string>; payment?: string; request?: { id: string; basket: string } };

export default function CheckoutPage() {
  const { items, subtotal, clear, ready } = useCart();
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const [fees, setFees] = useState<ShippingFees>({ rse: 0, seller: 3500, pickup: 0 });
  const [stores, setStores] = useState<Record<string, StoreInfo>>({});
  const [delivery, setDelivery] = useState<Record<string, string>>({});
  const [f, setF] = useState(EMPTY_CONTACT);
  const [preferredPay, setPay] = useState("");
  const [payment, setPayment] = useState<ReturnType<typeof paymentSettings> | null>(null);
  const methods = payment ? PAYMENT_METHODS.filter(method => method === "cash_on_delivery" || paymentDestination(method, payment)) : [];
  const pay = methods.find(method => method === preferredPay) ?? methods[0] ?? "";
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const lock = useRef(false);
  const finished = useRef(false);
  const request = useRef<Draft["request"]>(undefined);
  const [loadedKey, setLoadedKey] = useState("");
  const key = user ? `rse.checkout.v1.${user.id}` : "";
  const saveDraft = () => {
    try { localStorage.setItem(key, JSON.stringify({ contact: f, delivery, payment: preferredPay, request: request.current })); } catch {}
  };

  const groups = useMemo(() => items.reduce<Record<string, typeof items>>((a, i) => { (a[i.store_id] ||= []).push(i); return a; }, {}), [items]);

  useEffect(() => { if (!loading && !user) router.replace("/entrar?next=/checkout"); }, [loading, user, router]);
  useEffect(() => {
    if (!key) return;
    let saved: Draft | undefined;
    try { saved = JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined; } catch {}
    setF({ ...EMPTY_CONTACT, ...saved?.contact });
    setDelivery(saved?.delivery ?? {});
    setPay(saved?.payment ?? "");
    request.current = saved?.request;
    setLoadedKey(key);
  }, [key]);
  useEffect(() => {
    if (profile && key && key === loadedKey) setF((x) => ({ ...x, name: x.name || profile.full_name || "", phone: x.phone || profile.phone || "" }));
  }, [profile, key, loadedKey]);
  useEffect(() => {
    supabaseBrowser().from("settings").select("value").eq("key", "payment").maybeSingle().then(({ data, error }) => {
      setPayment(paymentSettings(error ? { iban: "", bank_beneficiary: "" } : data?.value));
    });
  }, []);
  useEffect(() => {
    if (key && key === loadedKey && !finished.current) saveDraft();
  });
  useEffect(() => { if (items.length) track("InitiateCheckout", { value: subtotal, currency: "AOA", num_items: items.reduce((a, i) => a + i.quantity, 0), content_ids: items.map((i) => i.product_id) }); }, [items.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const ids = Object.keys(groups);
    if (!ids.length) return;
    const sb = supabaseBrowser();
    sb.from("settings").select("value").eq("key", "shipping").maybeSingle().then(({ data }) => data && setFees(data.value));
    sb.from("stores").select("id,delivery_methods").in("id", ids).then(({ data }) => {
      const m: Record<string, StoreInfo> = {};
      (data ?? []).forEach((s: StoreInfo) => (m[s.id] = s));
      setStores(m);
      setDelivery((d) => { const n = { ...d }; ids.forEach((id) => { const options = m[id]?.delivery_methods ?? ["rse"]; if (!options.includes(n[id])) n[id] = options[0] ?? "rse"; }); return n; });
    });
  }, [groups]);

  const zoneFee = Number(fees.zones?.[f.province] ?? fees.rse ?? 0);
  const feeFor = (m: string) => m === "pickup" ? 0 : zoneFee + (m === "seller" ? Number(fees.seller ?? 0) : 0);
  const shipping = Object.keys(groups).reduce((a, id) => a + feeFor(delivery[id] ?? "rse"), 0);

  async function placeOrder() {
    if (lock.current || finished.current || !key || key !== loadedKey || !pay) return false;
    lock.current = true;
    setBusy(true); setErr(null);
    const order = {
      p_items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })).sort((a, b) => a.product_id.localeCompare(b.product_id)),
      p_contact_name: f.name.trim(), p_contact_phone: f.phone.trim(),
      p_address: { province: f.province, city: f.city.trim(), street: f.street.trim(), reference: f.ref.trim() },
      p_payment_method: pay, p_delivery: delivery, p_notes: f.notes.trim() || null,
    };
    try {
      const basket = JSON.stringify(order.p_items);
      if (request.current?.basket !== basket) request.current = { id: crypto.randomUUID(), basket };
      saveDraft();
      const sb = supabaseBrowser();
      let result = await sb.rpc("place_order_once", { ...order, p_request_id: request.current.id });
      if (result.error?.code === "PGRST202") result = await sb.rpc("place_order", order);
      if (result.error) throw result.error;
      finished.current = true;
      try { localStorage.removeItem(key); } catch {}
      clear();
      void attributeOrder(result.data.id).catch(() => {});
      router.replace(`/conta/encomendas/${result.data.id}?nova=1`);
      return true;
    } catch (error) {
      setErr(rpcError(error as { message?: string }));
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (!ready || loading || !key || loadedKey !== key) return <div className="skeleton mt-6 h-72" />;
  if (!items.length) return <div className="card mx-auto mt-8 max-w-md p-8 text-center"><p>Carrinho vazio.</p><Link href="/" className="btn-primary mt-4">Ver produtos</Link></div>;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <form id="checkout-form" onSubmit={(event) => { event.preventDefault(); void placeOrder(); }} className="pt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
      <div className="min-w-0 space-y-4">
        <div className="px-1">
          <h1 className="text-2xl font-extrabold tracking-tight">Finalizar compra</h1>
          <ol className="mt-2 flex items-center gap-2 text-[11.5px] font-semibold text-ink/45">
            <li className="text-ink/70">Carrinho</li><li aria-hidden className="h-px w-5 bg-neutral-900/20" />
            <li className="rounded-full bg-neutral-950 px-2.5 py-1 text-white">Dados e pagamento</li><li aria-hidden className="h-px w-5 bg-neutral-900/20" />
            <li>Confirmação</li>
          </ol>
        </div>
        <section className="card space-y-4 p-4 sm:p-5">
          <h2 className="flex items-center gap-2.5 text-[15px] font-extrabold tracking-tight"><span className="grid size-7 place-items-center rounded-full bg-neutral-950 text-xs font-bold text-white">1</span>Contacto e endereço</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Nome</label><input required value={f.name} onChange={set("name")} className="input" /></div>
            <div><label className="label">Telefone</label><input required value={f.phone} onChange={set("phone")} inputMode="tel" className="input" /></div>
            <div><label className="label">Província</label><select value={f.province} onChange={set("province")} className="input">{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></div>
            <div><label className="label">Município / Bairro</label><input required value={f.city} onChange={set("city")} className="input" /></div>
            <div className="sm:col-span-2"><label className="label">Rua, casa, edifício</label><input required value={f.street} onChange={set("street")} className="input" /></div>
            <div className="sm:col-span-2"><label className="label">Ponto de referência</label><input value={f.ref} onChange={set("ref")} className="input" /></div>
          </div>
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="flex items-center gap-2.5 text-[15px] font-extrabold tracking-tight"><span className="grid size-7 place-items-center rounded-full bg-neutral-950 text-xs font-bold text-white">2</span>Entrega</h2>
          <p className="text-xs text-ink/55">O envio é calculado pela distância até à província de entrega ({f.province}).</p>
          {Object.entries(groups).map(([sid, g]) => (
            <div key={sid} className="rounded-2xl bg-mist p-3">
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink"><Store className="h-4 w-4 shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{g[0].store_name}</span><span className="font-normal text-ink/60">· {g.length} {g.length === 1 ? "artigo" : "artigos"}</span></p>
              <div className="mt-2 grid gap-2">
                {(stores[sid]?.delivery_methods ?? ["rse"]).map((m) => (
                  <label key={m} className={`flex cursor-pointer items-center gap-3 rounded-2xl border bg-white p-3.5 text-sm transition ${delivery[sid] === m ? "border-neutral-950 ring-1 ring-neutral-950" : "border-neutral-900/10"}`}>
                    <input type="radio" name={`d-${sid}`} checked={delivery[sid] === m} onChange={() => setDelivery({ ...delivery, [sid]: m })} className="size-4 shrink-0 accent-neutral-950" />
                    <span className="min-w-0 flex-1">{DELIVERY[m]}<span className="block text-xs text-ink/65">{DELIVERY_HINT[m]}</span></span><span className="shrink-0 font-semibold">{feeFor(m) ? kz(feeFor(m)) : "Grátis"}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="flex items-center gap-2.5 text-[15px] font-extrabold tracking-tight"><span className="grid size-7 place-items-center rounded-full bg-neutral-950 text-xs font-bold text-white">3</span>Pagamento</h2>
          <p className="text-sm text-ink/70">Escolha como quer pagar. Os pagamentos antecipados são verificados pela nossa equipa.</p>
          {!payment && <p role="status" className="text-sm">A carregar métodos de pagamento…</p>}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {methods.map((k) => {
              const logo = PAYMENT_LOGOS[k];
              const on = pay === k;
              return (
                <label key={k} className={`relative flex min-h-[92px] min-w-0 cursor-pointer justify-center flex-col items-center gap-2 rounded-2xl border p-3 text-center transition active:scale-[0.98] ${on ? "border-neutral-950 bg-white ring-1 ring-neutral-950" : "border-neutral-900/10 bg-mist hover:border-neutral-900/25"}`}>
                  <input type="radio" name="pay" className="sr-only" checked={on} onChange={() => setPay(k)} />
                  {!logo ? <Landmark aria-hidden className="h-9 w-9 rounded-xl bg-white p-1.5 ring-1 ring-slate-200" /> : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt="" className="h-9 w-auto max-w-full rounded-xl bg-white object-contain p-1 ring-1 ring-slate-200" />
                  )}
                  <span className="text-[12.5px] font-bold leading-tight text-ink">{PAY_METHOD[k]}</span>
                  {on && <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-neutral-950 text-white"><Check className="size-3" strokeWidth={3} /></span>}
                </label>
              );
            })}
          </div>
          {pay && payment && <PaymentInstructions key={pay} method={pay} settings={payment} amount={subtotal + shipping} />}
          <textarea value={f.notes} onChange={set("notes")} placeholder="Notas para a entrega (opcional)" className="input min-h-20" />
        </section>
      </div>
      <aside className="card mt-4 h-fit space-y-2.5 p-4 sm:p-5 lg:sticky lg:top-36 lg:mt-[4.6rem]">
        <h2 className="text-[15px] font-extrabold tracking-tight">Resumo da encomenda</h2>
        <ul className="max-h-64 space-y-2.5 overflow-y-auto border-b border-neutral-900/10 pb-3">
          {items.map((i) => (
            <li key={i.product_id} className="flex items-center gap-3">
              <span className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.image || "/p/smartphone.webp"} alt="" className="size-14 rounded-xl bg-mist object-contain p-1" />
                <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-neutral-950 px-1 text-[10.5px] font-bold leading-5 text-white">{i.quantity}</span>
              </span>
              <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-snug">{i.name}</span>
              <b className="shrink-0 text-[13px]">{kz(i.price * i.quantity)}</b>
            </li>
          ))}
        </ul>
        <div className="flex justify-between text-sm"><span className="text-ink/60">Produtos</span><span>{kz(subtotal)}</span></div>
        <div className="flex justify-between text-sm"><span className="text-ink/60">Envio para {f.province}</span><span>{shipping ? kz(shipping) : "Grátis"}</span></div>
        <div className="flex items-baseline justify-between border-t border-neutral-900/10 pt-3 text-xl font-extrabold tracking-tight"><span>Total</span><span>{kz(subtotal + shipping)}</span></div>
        {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <div className="lg:hidden"><SlideCommit label="Deslize para encomendar" doneLabel="Encomenda criada" errorLabel="Verifique os dados" disabled={busy || !pay} onConfirm={() => { const fm = document.getElementById("checkout-form") as HTMLFormElement | null; return fm?.reportValidity() ? placeOrder() : false; }} /></div>
        <button disabled={busy || !pay} className="btn-primary hidden h-12 w-full lg:inline-flex">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}Confirmar encomenda</button>
        <WhatsAppPurchase items={items} className="w-full" />
        <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-[11.5px] text-ink/70"><ShieldCheck className="size-3.5 shrink-0" />{pay === "cash_on_delivery" ? "Sem pagamento antecipado." : "Pagamento verificado pela nossa equipa antes do envio."}</p>
      </aside>
    </form>
  );
}
