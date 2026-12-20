"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import Link from "@/components/ui/native-link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { DELIVERY_STATES, NEXT_DELIVERY, deliveryIsOpen, deliveryTime } from "@/lib/roque-track";
import { useDeliveryFeed, useDeliveryEvents } from "@/components/track/use-delivery-feed";

type Destination = { address: {province?: string; city?: string; neighborhood?: string; street?: string; reference?: string};
  contact_name: string; contact_phone: string; notes: string | null };

export default function RiderPage() {
  const { user, loading } = useAuth();
  const [rider, setRider] = useState<{ id: string; active: boolean; name?: string }>();
  const [selected, setSelected] = useState("");
  const [sharing, setSharing] = useState<string>();
  const [destination, setDestination] = useState<{ id: string; value: Destination | null }>();
  const [message, setMessage] = useState("");
  const [gps, setGps] = useState("");
  const [busy, setBusy] = useState(false);
  const lastSent = useRef(0);
  useEffect(() => {
    if (!user) return;
    let current = true;
    void supabaseBrowser().from("roque_riders").select("name,active").eq("user_id",user.id).maybeSingle()
      .then(({data,error}) => { if (current) { setRider({id:user.id,active:!!data?.active,name:data?.name}); if(error)setMessage(rpcError(error)); } });
    return () => { current = false; };
  }, [user]);
  const allowed = !!user && rider?.id === user.id && rider.active;
  const { rows, connected, loaded, version, error } = useDeliveryFeed("rider_id",user?.id??"",allowed);
  const order = rows.find(row => row.order_id === selected) ?? rows.find(row => deliveryIsOpen(row.status)) ?? rows[0];
  const orderId = order?.order_id;
  const status = order?.status;
  const open = !!status && deliveryIsOpen(status);
  const events = useDeliveryEvents(orderId,version);
  const currentDestination = open && destination?.id === orderId ? destination?.value : null;
  const watching = !!orderId && sharing === orderId && status === "en_route";

  useEffect(() => {
    if (!orderId || !open) return;
    let current = true;
    void supabaseBrowser().rpc("roque_rider_destination",{p_order:orderId}).then(({data,error}) => {
      if (current) { setDestination({id:orderId,value:data as Destination | null}); if(error)setMessage(rpcError(error)); }
    });
    return () => { current = false; };
  }, [orderId,open]);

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
      void supabaseBrowser().rpc("update_roque_delivery_position",{p_order:orderId,p_lat:latitude,p_lon:longitude,p_accuracy:accuracy})
        .then(({data,error}) => {
          pending = false;
          if (!alive) return;
          lastSent.current = now;
          if (error) {
            setGps(error.code === "42501" ? "Esta entrega já não está disponível para partilha." : "Não foi possível enviar a localização. A tentar novamente quando o GPS actualizar.");
            if (error.code === "42501") setSharing(undefined);
          } else if (data === true) setGps("Localização partilhada.");
        });
    }, reason => {
      if (!alive) return;
      setGps(reason.code === reason.PERMISSION_DENIED ? "Autorize a localização no navegador e tente novamente." : "GPS indisponível. Aguarde num local com sinal.");
      if (reason.code === reason.PERMISSION_DENIED) setSharing(undefined);
    }, {enableHighAccuracy:true,maximumAge:5_000,timeout:20_000});
    return () => { alive = false; navigator.geolocation.clearWatch(watch); };
  }, [orderId,watching]);

  async function advance() {
    if (!order || busy) return;
    const next = NEXT_DELIVERY[order.status];
    if (!next || (next === "delivered" && !window.confirm("Confirmar que entregou a encomenda?"))) return;
    setBusy(true); setMessage("");
    const {error: err} = await supabaseBrowser().rpc("set_roque_delivery_status",{p_order:order.order_id,p_status:next});
    if (err) setMessage(rpcError(err));
    else { setMessage(DELIVERY_STATES[next]); if (next === "delivered") setSharing(undefined); }
    setBusy(false);
  }

  return <div className="mx-auto max-w-xl space-y-4 pt-5">
    <section className="card p-5"><p className="text-xs font-bold uppercase tracking-wide text-promo">Roque Track</p><h1 className="mt-1 text-2xl font-extrabold">Painel do motoboy</h1><p className="mt-2 text-sm text-ink/70">Consulte as suas entregas e partilhe a localização apenas enquanto estiver em rota.</p></section>
    {loading || (user && rider?.id !== user.id) ? <p className="card p-4 text-sm">A carregar…</p> : !user ? <Link className="btn-primary" href="/entrar?next=/motoboy">Entrar na conta</Link> :
      !allowed ? <p className="card p-4 text-sm">Esta conta ainda não está autorizada como motoboy. Contacte a equipa Roque.</p> : <>
        <div className="flex items-center justify-between gap-2 px-1"><p className="font-bold">{rider?.name}</p><span className="rounded-full bg-mist px-3 py-1 text-xs">{connected?"Ligação em tempo real":"Ligação a verificar"}</span></div>
        {error ? <p className="card p-4 text-sm">Não foi possível actualizar as entregas.</p> : loaded && !rows.length ? <p className="card p-4 text-sm">Sem entregas atribuídas.</p> : null}
        {order && <section className="card space-y-4 p-4">
          <label className="block text-sm">Encomenda<select className="input mt-1" value={orderId} onChange={e=>{setSelected(e.target.value);setSharing(undefined);setGps("");}}>
            {[...rows].sort((a,b)=>Number(deliveryIsOpen(b.status))-Number(deliveryIsOpen(a.status))).map(r=><option key={r.order_id} value={r.order_id}>{r.order_code} · {DELIVERY_STATES[r.status]}</option>)}</select></label>
          <h2 className="text-lg font-extrabold">{DELIVERY_STATES[order.status]}</h2>
          {currentDestination && <address className="space-y-1 rounded-xl bg-mist p-3 text-sm not-italic [overflow-wrap:anywhere]">
            <p className="font-bold">{currentDestination.contact_name}</p>
            <a href={`tel:${currentDestination.contact_phone.replace(/[^+\d]/g,"")}`} className="underline">{currentDestination.contact_phone}</a>
            <p>{[currentDestination.address?.street,currentDestination.address?.neighborhood,currentDestination.address?.city,currentDestination.address?.province].filter(Boolean).join(", ")}</p>
            {currentDestination.address?.reference && <p>Referência: {currentDestination.address.reference}</p>}
            {currentDestination.notes && <p>Nota: {currentDestination.notes}</p>}
          </address>}
          {order.status === "en_route" && <>
            <p className="text-sm text-ink/65">Mantenha esta página aberta. A partilha pára ao terminar a entrega, ao sair da página ou quando tocar em parar.</p>
            <button type="button" className="btn-ghost min-h-12 w-full" onClick={()=>{setGps(watching?"Partilha interrompida.":"A pedir localização ao dispositivo…");setSharing(watching?undefined:order.order_id);}}>{watching?"Parar partilha":"Partilhar a minha localização"}</button>
            {gps && <p role="status" className="text-sm">{gps}</p>}
          </>}
          {NEXT_DELIVERY[order.status] && <button type="button" className="btn-primary min-h-12 w-full" disabled={busy} onClick={()=>void advance()}>{({assigned:"Confirmar recolha",picked_up:"Iniciar viagem",en_route:"Confirmar entrega"} as Record<string,string>)[order.status]}</button>}
          {!!events.length && <ul className="space-y-1 border-t border-line pt-3 text-sm">{events.map(e=><li key={e.id}>{DELIVERY_STATES[e.status]} · {deliveryTime(e.created_at)}</li>)}</ul>}
        </section>}
      </>}
    {message && <p role="status" className="card p-3 text-sm">{message}</p>}
  </div>;
}
