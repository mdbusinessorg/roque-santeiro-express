"use client";

import { Truck } from "lucide-react";
import { DeliveryMap } from "@/components/track/delivery-map";
import { useDeliveryEvents, useDeliveryFeed } from "@/components/track/use-delivery-feed";
import { DELIVERY_STATES, deliveryIsOpen, deliveryTime } from "@/lib/roque-track";
import { useAuth } from "@/lib/auth";
import Link from "@/components/ui/native-link";

export function RoqueTrackStatus({ orderId, code }: { orderId?: string; code?: string }) {
  const { user, loading } = useAuth();
  const { rows, connected, loaded, error, version } = useDeliveryFeed(orderId ? "order_id" : "order_code", orderId ?? code ?? "", !!user && !!(orderId || code));
  const row = rows[0];
  const events = useDeliveryEvents(row?.order_id, version);
  if (loading) return null;
  if (!user) return code ? <p className="card p-4 text-sm">A localização do motoboy é privada. <Link className="font-bold underline" href="/entrar?next=/conta/encomendas">Entre para acompanhar a sua encomenda.</Link></p> : null;
  if (!loaded || !row) return error ? <p className="card p-4 text-sm" role="status">Não foi possível actualizar o Roque Track.</p> : null;
  const live = connected && deliveryIsOpen(row.status);
  return <section className="card min-w-0 space-y-3 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-extrabold"><Truck className="size-5 text-promo" />Roque Track</h3>
      <span className="rounded-full bg-mist px-3 py-1 text-xs font-semibold" role="status">{DELIVERY_STATES[row.status]}</span>
    </div>
    {row.located_at && row.latitude !== null && row.longitude !== null ? <>
      <p className="text-sm text-ink/70">Última localização: {deliveryTime(row.located_at)}{live ? " · Actualizações ligadas" : ""}</p>
      {deliveryIsOpen(row.status) && <DeliveryMap latitude={row.latitude} longitude={row.longitude} />}
    </> : <p className="text-sm text-ink/65">{deliveryIsOpen(row.status) ? "A aguardar a primeira localização partilhada pelo motoboy." : "A partilha da localização está encerrada."}</p>}
    {!!events.length && <ol aria-label="Histórico da entrega" className="space-y-2 border-t border-line pt-3 text-sm">
      {events.map(e => <li key={e.id} className="flex flex-wrap justify-between gap-1"><span>{DELIVERY_STATES[e.status]}</span><time className="text-ink/55" dateTime={e.created_at}>{deliveryTime(e.created_at)}</time></li>)}
    </ol>}
  </section>;
}
