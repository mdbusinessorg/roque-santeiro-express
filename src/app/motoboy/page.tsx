"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import Link from "@/components/ui/native-link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { DELIVERY_STATES, NEXT_DELIVERY, deliveryIsOpen, deliveryTime } from "@/lib/roque-track";
import { useDeliveryFeed, useDeliveryEvents } from "@/components/track/use-delivery-feed";
import { DeliveryMap } from "@/components/track/delivery-map";
import { CheckCircle2, MapPin, Phone, Truck } from "lucide-react";

type Destination = { address: {province?: string; city?: string; neighborhood?: string; street?: string; reference?: string};
  contact_name: string; contact_phone: string; notes: string | null };

const ACTIONS: Record<string, string> = { assigned: "Recolhi a encomenda", picked_up: "Iniciar viagem", en_route: "Confirmar entrega" };

export default function RiderPage() {
  const { user, loading } = useAuth();
  const [rider, setRider] = useState<{ id: string; active: boolean; name?: string }>();
  const [sharing, setSharing] = useState<string>();
  const [destination, setDestination] = useState<{ id: string; value: Destination | null }>();
  const [message, setMessage] = useState("");
  const [gps, setGps] = useState("");
  const [busy, setBusy] = useState(false);
  const lastSent = useRef(0);

  useEffect(() => {
    if (!user) return;
    let current = true;
    void supabaseBrowser().from("roque_riders").select("name,active").eq("user_id", user.id).maybeSingle()
      .then(({ data, error }) => { if (current) { setRider({ id: user.id, active: !!data?.active, name: data?.name }); if (error) setMessage(rpcError(error)); } });
    return () => { current = false; };
  }, [user]);

  const allowed = !!user && rider?.id === user.id && rider.active;
  const { rows, connected, loaded, version, error } = useDeliveryFeed("rider_id", user?.id ?? "", allowed);
  const order = rows.find((row) => deliveryIsOpen(row.status)) ?? rows[0];
  const orderId = order?.order_id;
  const status = order?.status;
  const open = !!status && deliveryIsOpen(status);
  const events = useDeliveryEvents(orderId, version);
  const currentDestination = open && destination?.id === orderId ? destination?.value : null;
  const watching = !!orderId && sharing === orderId && status === "en_route";
  const customerPoint = order?.customer_latitude != null && order?.customer_longitude != null
    ? { latitude: order.customer_latitude, longitude: order.customer_longitude } : null;
  const pending = rows.filter((row) => deliveryIsOpen(row.status)).length;

  useEffect(() => {
    if (!orderId || !open) return;
    let current = true;
    void supabaseBrowser().rpc("roque_rider_destination", { p_order: orderId }).then(({ data, error }) => {
      if (current) { setDestination({ id: orderId, value: data as Destination | null }); if (error) setMessage(rpcError(error)); }
    });
    return () => { current = false; };
  }, [orderId, open]);

  useEffect(() => {
    if (!watching || !orderId) return;
    if (!navigator.geolocation || !window.isSecureContext) {
      setGps("A localização precisa de um navegador compatível e ligação HTTPS."); setSharing(undefined); return;
    }
    lastSent.current = 0;
    let alive = true;
    let pending = false;
    const watch = navigator.geolocation.watchPosition(position => {
      const now = Date.now();
      if (!alive || pending || now - lastSent.current < 8_000 || now - position.timestamp > 60_000) return;
      pending = true;
      const { latitude, longitude, accuracy } = position.coords;
      void supabaseBrowser().rpc("update_roque_delivery_position", { p_order: orderId, p_lat: latitude, p_lon: longitude, p_accuracy: accuracy })
        .then(({ data, error }) => {
          pending = false;
          if (!alive) return;
          lastSent.current = now;
          if (error) {
            setGps(error.code === "42501" ? "Esta entrega já não está disponível para partilha." : "Não foi possível enviar a localização. A tentar novamente quando o GPS actualizar.");
            if (error.code === "42501") setSharing(undefined);
          } else if (data === true) setGps("Localização partilhada com o cliente.");
        });
    }, reason => {
      if (!alive) return;
      setGps(reason.code === reason.PERMISSION_DENIED ? "Autorize a localização no navegador e tente novamente." : "GPS indisponível. Aguarde num local com sinal.");
      if (reason.code === reason.PERMISSION_DENIED) setSharing(undefined);
    }, { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 });
    return () => { alive = false; navigator.geolocation.clearWatch(watch); };
  }, [orderId, watching]);

  async function advance() {
    if (!order || busy) return;
    const next = NEXT_DELIVERY[order.status];
    if (!next || (next === "delivered" && !window.confirm("Confirmar que entregou a encomenda?"))) return;
    setBusy(true); setMessage("");
    const { error: err } = await supabaseBrowser().rpc("set_roque_delivery_status", { p_order: order.order_id, p_status: next });
    if (err) setMessage(rpcError(err));
    else {
      setMessage(DELIVERY_STATES[next]);
      if (next === "delivered") setSharing(undefined);
      if (next === "en_route") { setGps("A pedir localização ao dispositivo…"); setSharing(order.order_id); }
    }
    setBusy(false);
  }

  if (loading || (user && rider?.id !== user.id)) return <div className="mx-auto max-w-xl pt-5"><div className="skeleton h-60" /></div>;
  if (!user) return <div className="mx-auto max-w-xl space-y-4 pt-5">
    <section className="card p-6 text-center">
      <Truck aria-hidden className="mx-auto size-10 text-promo" />
      <h1 className="mt-3 text-2xl font-extrabold">Painel do motoboy</h1>
      <p className="mt-1 text-sm text-ink/65">Entre com a conta de motoboy para ver as entregas.</p>
      <Link className="btn-primary mt-4 min-h-12 w-full" href="/entrar?next=/motoboy">Entrar</Link>
    </section>
  </div>;
  if (!allowed) return <div className="mx-auto max-w-xl pt-5"><p className="card p-4 text-sm">Esta conta ainda não está autorizada como motoboy. Contacte a equipa Roque.</p></div>;

  return <div className="mx-auto max-w-xl space-y-4 pb-8 pt-5">
    <section className="card flex items-center justify-between gap-3 p-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-promo">Roque Track</p>
        <h1 className="text-xl font-extrabold">Olá, {rider?.name ?? "Motoboy"}</h1>
        <p className="text-xs text-ink/60">{connected ? "Ligação em tempo real" : "A ligar…"}</p>
      </div>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-promo/10 text-promo"><Truck aria-hidden className="size-6" /></span>
    </section>

    {error ? <p className="card p-4 text-sm">Não foi possível actualizar as entregas.</p>
      : loaded && !rows.length ? <section className="card p-6 text-center"><CheckCircle2 aria-hidden className="mx-auto size-8 text-emerald-600" /><p className="mt-2 font-bold">Sem entregas atribuídas</p><p className="mt-1 text-sm text-ink/60">Quando um pagamento for confirmado, a entrega aparece aqui automaticamente.</p></section>
      : order && <>
        {pending > 1 && <p className="px-1 text-xs font-semibold text-amber-800">Tem {pending} entregas em aberto. Esta é a mais recente.</p>}
        <section className="card space-y-4 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">{order.order_code}</h2>
            <span className="rounded-full bg-mist px-3 py-1 text-xs font-bold">{DELIVERY_STATES[order.status]}</span>
          </div>
          {currentDestination && <address className="space-y-2 rounded-xl bg-mist p-3 text-sm not-italic [overflow-wrap:anywhere]">
            <p className="font-bold">{currentDestination.contact_name}</p>
            <a href={`tel:${currentDestination.contact_phone.replace(/[^+\d]/g, "")}`} className="flex min-h-11 items-center gap-2 font-semibold text-brand-700 underline"><Phone aria-hidden className="size-4 shrink-0" />{currentDestination.contact_phone}</a>
            <p className="flex items-start gap-2"><MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-ink/50" /><span>{[currentDestination.address?.street, currentDestination.address?.neighborhood, currentDestination.address?.city, currentDestination.address?.province].filter(Boolean).join(", ")}</span></p>
            {currentDestination.address?.reference && <p>Referência: {currentDestination.address.reference}</p>}
            {currentDestination.notes && <p>Nota: {currentDestination.notes}</p>}
          </address>}
          {order.status === "en_route" && <>
            <p className="text-xs text-ink/65">Mantenha esta página aberta. A partilha pára ao terminar a entrega.</p>
            <button type="button" className="btn-ghost min-h-12 w-full" onClick={() => { setGps(watching ? "Partilha interrompida." : "A pedir localização ao dispositivo…"); setSharing(watching ? undefined : order.order_id); }}>{watching ? "Parar partilha da localização" : "Partilhar a minha localização"}</button>
            {gps && <p role="status" className="text-sm">{gps}</p>}
          </>}
          {order.latitude != null && order.longitude != null && deliveryIsOpen(order.status) &&
            <DeliveryMap open latitude={order.latitude} longitude={order.longitude} customer={customerPoint} />}
          {!order.latitude && customerPoint &&
            <DeliveryMap open latitude={customerPoint.latitude} longitude={customerPoint.longitude} />}
          {NEXT_DELIVERY[order.status] && <button type="button" className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-promo text-base font-bold text-white shadow-lg shadow-promo/30 transition active:scale-[0.98] disabled:opacity-70" disabled={busy} onClick={() => void advance()}>{ACTIONS[order.status]}</button>}
          {!!events.length && <ul className="space-y-1 border-t border-line pt-3 text-sm">{events.map(e => <li key={e.id} className="flex justify-between gap-2"><span>{DELIVERY_STATES[e.status]}</span><time className="text-ink/55">{deliveryTime(e.created_at)}</time></li>)}</ul>}
        </section>
      </>}
    {message && <p role="status" className="card p-3 text-sm">{message}</p>}
  </div>;
}
