"use client";

import { cartLineKey, checkoutLines } from "@/lib/product-variants";

import { track } from "@/lib/tracking";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/ui/native-link";
import { WhatsAppPurchase } from "@/components/store/whatsapp-purchase";
import { PaymentInstructions } from "@/components/store/payment-instructions";
import { attributeOrder } from "@/components/partners/ref-capture";
import { useRouter } from "next/navigation";
import { ChevronDown, Landmark, Loader2, Lock, MapPin, ShieldCheck, Store, Truck } from "lucide-react";
import { useCart } from "@/lib/cart/cart";
import { useAuth } from "@/lib/auth";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { PAY_METHOD, PROVINCES, kz } from "@/lib/utils";
import { PAYMENT_LOGOS, PAYMENT_METHODS, paymentDestination, paymentSettings } from "@/lib/payment-details";
import { flatShippingFee, pickupEnabled, consolidatedShippingFee } from "@/lib/shipping-fee";

const EMPTY_CONTACT = { name: "", phone: "", province: "Luanda", city: "", neighborhood: "", street: "", ref: "", notes: "", pin: "" };
type Draft = { contact?: typeof EMPTY_CONTACT; payment?: string; delivery?: "delivery" | "pickup"; request?: { id: string; basket: string } };

export default function CheckoutPage() {
  const { items, subtotal, clear, ready } = useCart();
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const [fees, setFees] = useState<Parameters<typeof consolidatedShippingFee>[0] | undefined>();
  const [shippingError, setShippingError] = useState(false);
  const [f, setF] = useState(EMPTY_CONTACT);
  const [delivery, setDelivery] = useState<"delivery" | "pickup">("delivery");
  const [preferredPay, setPay] = useState("");
  const [payment, setPayment] = useState<ReturnType<typeof paymentSettings> | null>(null);
  const methods = payment ? PAYMENT_METHODS.filter(method => method === "cash_on_delivery" || paymentDestination(method, payment)) : [];
  const pay = methods.find(method => method === preferredPay) ?? methods[0] ?? "";
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pinStatus, setPinStatus] = useState("");
  const lock = useRef(false);
  const finished = useRef(false);
  const request = useRef<Draft["request"]>(undefined);
  const [loadedKey, setLoadedKey] = useState("");
  const key = user ? `rse.checkout.v1.${user.id}` : "";
  const saveDraft = () => {
    try { localStorage.setItem(key, JSON.stringify({ contact: f, payment: preferredPay, delivery, request: request.current })); } catch {}
  };

  useEffect(() => { if (!loading && !user) router.replace("/entrar?next=/checkout"); }, [loading, user, router]);
  useEffect(() => {
    if (!key) return;
    let saved: Draft | undefined;
    try { saved = JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined; } catch {}
    setF({ ...EMPTY_CONTACT, ...saved?.contact });
    setPay(saved?.payment ?? "");
    setDelivery(saved?.delivery === "pickup" ? "pickup" : "delivery");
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
    supabaseBrowser().from("settings").select("value").eq("key", "shipping").maybeSingle().then(({ data, error }) => {
      if (error) setShippingError(true);
      else setFees(data?.value ?? null);
    });
  }, []);

  const shipping = fees === undefined ? null : delivery === "pickup" ? 0 : flatShippingFee(fees);

  async function placeOrder() {
    if (lock.current || finished.current || !key || key !== loadedKey || !pay || shipping === null) return false;
    lock.current = true;
    setBusy(true); setErr(null);
    const order = {
      p_items: checkoutLines(items),
      p_contact_name: f.name.trim(), p_contact_phone: f.phone.trim(),
      p_address: { province: f.province, city: f.city.trim(), neighborhood: f.neighborhood.trim(), street: f.street.trim(), reference: f.ref.trim(), ...(f.pin ? { map_pin: f.pin } : {}) },
      p_payment_method: pay, p_delivery: { method: delivery }, p_notes: f.notes.trim() || null,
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
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    setF((current) => ({ ...current, [k]: value }));
  };
  function locate() {
    if (!navigator.geolocation) { setPinStatus("Localização indisponível neste dispositivo."); return; }
    setPinStatus("A obter localização… aceite o pedido de permissão do navegador.");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setF((current) => ({ ...current, pin: `${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}` }));
      setPinStatus("Localização adicionada. O motoboy vai ver o seu ponto exacto.");
    }, (error) => setPinStatus(error.code === error.PERMISSION_DENIED
      ? "Permissão negada. Toque no cadeado do navegador, permita a localização e tente de novo."
      : "Não foi possível obter a localização. Tente ao ar livre ou continue sem ela."), { timeout: 20_000, enableHighAccuracy: true, maximumAge: 30_000 });
  }

  return (
    <form id="checkout-form" onSubmit={(event) => { event.preventDefault(); void placeOrder(); }} className="mx-auto max-w-5xl pb-4 pt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
      <div className="min-w-0 space-y-4">
        <div className="px-1">
          <Link href="/carrinho" className="text-sm font-semibold text-ink/65 hover:underline">← Voltar ao carrinho</Link>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Finalizar compra</h1>
          <p className="mt-1 text-sm text-ink/65">Indique onde entregar e escolha como pagar.</p>
        </div>
        <section className="card space-y-4 p-4 sm:p-5">
          <h2 className="text-lg font-extrabold tracking-tight">{delivery === "pickup" ? "Contacto" : "Contacto e morada"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className="label">Nome completo</span><input required autoComplete="name" value={f.name} onChange={set("name")} className="input" /></label>
            <label><span className="label">Telefone</span><input required type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} className="input" /></label>
            {delivery === "delivery" && <>
              <label><span className="label">Província</span><select autoComplete="address-level1" value={f.province} onChange={set("province")} className="input">{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></label>
              <label><span className="label">Município</span><input required={delivery === "delivery"} autoComplete="address-level2" value={f.city} onChange={set("city")} className="input" /></label>
              <label><span className="label">Bairro</span><input required={delivery === "delivery"} autoComplete="address-level3" value={f.neighborhood} onChange={set("neighborhood")} className="input" /></label>
              <label><span className="label">Morada ou ponto de referência</span><input required={delivery === "delivery"} autoComplete="street-address" value={f.street} onChange={set("street")} className="input" /></label>
            </>}
          </div>
          {delivery === "delivery" && <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-3.5">
            <p className="text-sm font-bold">Localização exacta para o motoboy <span className="font-normal text-ink/55">(opcional, recomendado)</span></p>
            <p className="mt-0.5 text-xs text-ink/60">Com ela o motoboy chega à sua porta sem telefonar a pedir indicações.</p>
            {f.pin
              ? <div className="mt-2.5 flex flex-wrap items-center gap-x-4 text-sm"><span className="font-semibold text-emerald-700">✓ Localização adicionada</span><a className="font-semibold underline" href={`https://www.google.com/maps?q=${encodeURIComponent(f.pin)}`} target="_blank" rel="noreferrer">Ver no mapa</a><button type="button" className="min-h-11 underline" onClick={() => { setF((current) => ({ ...current, pin: "" })); setPinStatus(""); }}>Remover</button></div>
              : <button type="button" onClick={locate} className="btn-primary mt-2.5 min-h-12 w-full sm:w-auto"><MapPin aria-hidden className="size-4" /> Partilhar a minha localização</button>}
            {pinStatus && <p role="status" className="mt-1.5 text-xs font-medium text-ink/70">{pinStatus}</p>}
          </div>}
          <details className="group border-t border-line pt-3">
            <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold">Nota para a entrega (opcional)<ChevronDown aria-hidden className="size-4 group-open:rotate-180" /></summary>
            <div className="mt-2">
              <label><span className="label">Notas para a entrega</span><textarea value={f.notes} onChange={set("notes")} className="input min-h-16" /></label>
            </div>
          </details>
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="text-lg font-extrabold tracking-tight">Como quer pagar?</h2>
          {!payment && <p role="status" className="text-sm">A carregar métodos de pagamento…</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {methods.map((k) => {
              const logo = PAYMENT_LOGOS[k];
              const on = pay === k;
              return (
                <label key={k} className={`flex min-h-12 min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 ${on ? "border-neutral-950 bg-mist" : "border-line bg-white hover:border-neutral-900/25"}`}>
                  <input type="radio" name="pay" className="size-4 shrink-0 accent-neutral-950" checked={on} onChange={() => setPay(k)} />
                  {!logo ? <Landmark aria-hidden className="size-7 shrink-0 rounded-lg bg-white p-1" /> : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt="" className="size-7 shrink-0 rounded-lg bg-white object-contain p-0.5" />
                  )}
                  <span className="text-sm font-semibold leading-tight text-ink">{PAY_METHOD[k]}</span>
                </label>
              );
            })}
          </div>
          {pay && pay !== "cash_on_delivery" && payment && shipping !== null && <details key={pay} className="group rounded-xl bg-mist px-3 py-2">
            <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold">Ver instruções de pagamento<ChevronDown aria-hidden className="size-4 group-open:rotate-180" /></summary>
            <div className="pb-2 pt-1"><PaymentInstructions method={pay} settings={payment} amount={subtotal + shipping} /></div>
          </details>}
        </section>
        <section className="card space-y-3 p-4 sm:p-5" id="entrega">
          <h2 className="text-lg font-extrabold tracking-tight">Como quer receber?</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${delivery === "delivery" ? "border-neutral-950 bg-mist" : "border-line bg-white hover:border-neutral-900/25"}`}>
              <input type="radio" name="delivery" className="size-4 shrink-0 accent-neutral-950" checked={delivery === "delivery"} onChange={() => setDelivery("delivery")} />
              <Truck aria-hidden className="size-6 shrink-0 text-ink/70" />
              <span className="min-w-0"><span className="block text-sm font-bold leading-tight">Entrega ao domicílio</span><span className="block text-xs text-ink/60">{fees === undefined ? "…" : `${kz(flatShippingFee(fees))} · uma só entrega, mesmo de várias lojas`}</span></span>
            </label>
            {(!fees || pickupEnabled(fees)) && <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${delivery === "pickup" ? "border-neutral-950 bg-mist" : "border-line bg-white hover:border-neutral-900/25"}`}>
              <input type="radio" name="delivery" className="size-4 shrink-0 accent-neutral-950" checked={delivery === "pickup"} onChange={() => setDelivery("pickup")} />
              <Store aria-hidden className="size-6 shrink-0 text-ink/70" />
              <span className="min-w-0"><span className="block text-sm font-bold leading-tight">Levantar na loja</span><span className="block text-xs text-ink/60">Grátis · Luanda, ponto combinado depois da confirmação</span></span>
            </label>}
          </div>
        </section>
      </div>
      <aside className="card mt-4 h-fit space-y-2.5 p-4 sm:p-5 lg:sticky lg:top-36 lg:mt-[4.6rem]">
        <h2 className="text-[15px] font-extrabold tracking-tight">Resumo da encomenda</h2>
        <ul className="max-h-64 space-y-2.5 overflow-y-auto border-b border-neutral-900/10 pb-3">
          {items.map((i) => (
            <li key={cartLineKey(i)} className="flex items-center gap-3">
              <span className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.image || "/p/smartphone.webp"} alt="" className="size-14 rounded-xl bg-mist object-contain p-1" />
                <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-neutral-950 px-1 text-[10.5px] font-bold leading-5 text-white">{i.quantity}</span>
              </span>
              <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-snug">{i.name}{i.variantLabel && <small className="block text-ink/65">{i.variantLabel}</small>}</span>
              <b className="shrink-0 text-[13px]">{kz(i.price * i.quantity)}</b>
            </li>
          ))}
        </ul>
        <div className="flex justify-between text-sm"><span className="text-ink/60">Produtos</span><span>{kz(subtotal)}</span></div>
        <div className="flex justify-between gap-2 text-sm"><span className="min-w-0 text-ink/60">{delivery === "pickup" ? "Levantar na loja" : "Entrega (uma só entrega, todas as lojas)"}</span><span className="shrink-0">{shipping === null ? "—" : shipping ? kz(shipping) : "Grátis"}</span></div>
        <div className="flex items-baseline justify-between border-t border-neutral-900/10 pt-3 text-xl font-extrabold tracking-tight"><span>Total</span><span>{shipping === null ? "—" : kz(subtotal + shipping)}</span></div>
        {shippingError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">Não foi possível calcular a entrega. Volte a carregar a página.</p>}
        {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <div className="pr-10 md:pr-0"><button type="submit" disabled={busy || !pay || shipping === null} className="btn-primary min-h-12 w-full">{busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Lock aria-hidden className="size-4" />}{busy ? "A registar encomenda…" : "CONFIRMAR E PAGAR"}</button></div>
        <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-[11.5px] text-ink/70"><ShieldCheck className="size-3.5 shrink-0" />{pay === "cash_on_delivery" ? "Sem pagamento antecipado." : "Pagamento verificado pela nossa equipa antes do envio."}</p>
        {shipping !== null && <div className="border-t border-line pr-10 pt-3 md:pr-0"><WhatsAppPurchase items={items} className="w-full" deliveryPlace={[f.neighborhood, f.city, f.province].map((part) => part.trim()).filter(Boolean).join(", ")} shipping={shipping} /></div>}
      </aside>
    </form>
  );
}
