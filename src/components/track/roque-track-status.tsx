"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed, Truck } from "lucide-react";
import { DeliveryMap } from "@/components/track/delivery-map";
import { useDeliveryEvents, useDeliveryFeed } from "@/components/track/use-delivery-feed";
import { DELIVERY_STATES, deliveryIsOpen, deliveryTime } from "@/lib/roque-track";
import { useAuth } from "@/lib/auth";
import Link from "@/components/ui/native-link";
import { supabaseBrowser } from "@/lib/supabase/client";

export function RoqueTrackStatus({ orderId, code }: { orderId?: string; code?: string }) {
  const { user, loading } = useAuth();
  const { rows, connected, loaded, error, version } = useDeliveryFeed(orderId ? "order_id" : "order_code", orderId ?? code ?? "", !!user && !!(orderId || code));
  const row = rows[0];
  const events = useDeliveryEvents(row?.order_id, version);
  const [live, setLive] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [gps, setGps] = useState("");
  const lastSent = useRef(0);

  const open = !!row && deliveryIsOpen(row.status);
  const customerPoint = row?.customer_latitude != null && row?.customer_longitude != null
    ? { latitude: row.customer_latitude, longitude: row.customer_longitude } : null;

  useEffect(() => {
    if (!sharing || !open || !row?.order_id) return;
    if (!navigator.geolocation || !window.isSecureContext) {
      setGps("A localização precisa de um navegador compatível e ligação segura.");
      setSharing(false);
      return;
    }
    const id = row.order_id;
    let alive = true;
    let pending = false;
    const watch = navigator.geolocation.watchPosition((position) => {
      const now = Date.now();
      if (!alive || pending || now - lastSent.current < 15_000 || now - position.timestamp > 60_000) return;
      pending = true;
      const { latitude, longitude, accuracy } = position.coords;
      void supabaseBrowser().rpc("share_customer_location", { p_order: id, p_lat: latitude, p_lon: longitude, p_accuracy: accuracy })
        .then(({ error }) => {
          pending = false;
          if (!alive) return;
          lastSent.current = now;
          setGps(error ? "Não foi possível partilhar a localização. A tentar novamente." : "A partilhar a sua localização com o motoboy.");
        });
    }, (reason) => {
      if (!alive) return;
      setGps(reason.code === reason.PERMISSION_DENIED
        ? "Sem a autorização de localização o motoboy não vê onde está. Pode acompanhar na mesma."
        : "GPS indisponível neste momento.");
      if (reason.code === reason.PERMISSION_DENIED) setSharing(false);
    }, { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 });
    return () => { alive = false; navigator.geolocation.clearWatch(watch); };
  }, [sharing, open, row?.order_id]);

  if (loading) return null;
  if (!user) return code ? <p className="card p-4 text-sm">A localização do motoboy é privada. <Link className="font-bold underline" href="/entrar?next=/conta/encomendas">Entre para acompanhar a sua encomenda.</Link></p> : null;
  if (!loaded || !row) return error ? <p className="card p-4 text-sm" role="status">Não foi possível actualizar o Roque Track.</p> : null;

  return <section className="card min-w-0 space-y-3 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-extrabold"><Truck className="size-5 text-promo" />Roque Track</h3>
      <span className="rounded-full bg-mist px-3 py-1 text-xs font-semibold" role="status">{DELIVERY_STATES[row.status]}</span>
    </div>
    {open && !live && (
      <button type="button" onClick={() => { setLive(true); setSharing(true); }}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-promo text-[15px] font-bold text-white shadow-lg shadow-promo/30 transition active:scale-[0.98]">
        <LocateFixed aria-hidden className="size-5" />Acompanhar a encomenda em tempo real
      </button>
    )}
    {live && open && !sharing && !gps && (
      <button type="button" onClick={() => setSharing(true)} className="btn-ghost min-h-11 w-full">Partilhar a minha localização</button>
    )}
    {gps && <p role="status" className="text-xs text-ink/65">{gps}</p>}
    {row.located_at && row.latitude !== null && row.longitude !== null ? <>
      <p className="text-sm text-ink/70">Última localização do motoboy: {deliveryTime(row.located_at)}{connected && open ? " · Actualizações ligadas" : ""}</p>
      {(live || !open) && <DeliveryMap open={live} latitude={row.latitude} longitude={row.longitude} customer={customerPoint} />}
    </> : <p className="text-sm text-ink/65">{open ? (live ? "A aguardar a primeira localização partilhada pelo motoboy. O mapa aparece assim que ele iniciar a viagem." : "O motoboy ainda não partilhou a localização.") : "A partilha da localização está encerrada."}</p>}
    {!!events.length && <ol aria-label="Histórico da entrega" className="space-y-2 border-t border-line pt-3 text-sm">
      {events.map(e => <li key={e.id} className="flex flex-wrap justify-between gap-1"><span>{DELIVERY_STATES[e.status]}</span><time className="text-ink/55" dateTime={e.created_at}>{deliveryTime(e.created_at)}</time></li>)}
    </ol>}
  </section>;
}
