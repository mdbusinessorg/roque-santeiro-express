"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { RoqueTrackStatus } from "@/components/track/roque-track-status";
import { useDeliveryFeed } from "@/components/track/use-delivery-feed";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { DELIVERY_STATES, deliveryTime } from "@/lib/roque-track";
import Link from "@/components/ui/native-link";

type Rider = { user_id: string; name: string; active: boolean };
type Order = { id: string; code: string; contact_name: string; payment_status: string; payment_method: string };
type Location = { id: number; latitude: number; longitude: number; accuracy: number; located_at: string };

function Dispatch() {
  const sb = supabaseBrowser();
  const [riders,setRiders] = useState<Rider[]>([]);
  const [orders,setOrders] = useState<Order[]>([]);
  const [orderId,setOrderId] = useState("");
  const [riderId,setRiderId] = useState("");
  const [locations,setLocations] = useState<{id:string; rows:Location[]}>();
  const [filter,setFilter] = useState("open");
  const [search,setSearch] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const {rows,connected,loaded,error,version} = useDeliveryFeed(null,"",true);
  const order = rows.find(d=>d.order_id===orderId);
  const list = useCallback(async () => {
    const [r,o] = await Promise.all([
      sb.from("roque_riders").select("user_id,name,active").order("name"),
      sb.from("orders").select("id,code,contact_name,payment_status,payment_method").or("payment_status.eq.paid,payment_method.eq.cash_on_delivery")
        .not("status","in","(delivered,cancelled,refunded,refund_requested)").order("created_at",{ascending:false}).limit(250),
    ]);
    if (r.error || o.error) setMessage(rpcError(r.error??o.error!));
    setRiders(r.data??[]); setOrders(o.data??[]);
  },[sb]);
  useEffect(() => { void list(); },[list]);
  useEffect(() => {
    if(!orderId) return;
    let alive=true;
    void sb.from("roque_delivery_locations").select("id,latitude,longitude,accuracy,located_at").eq("order_id",orderId)
      .order("located_at",{ascending:false}).limit(25).then(({data})=>{if(alive)setLocations({id:orderId,rows:data??[]});});
    return ()=>{alive=false;};
  },[sb,orderId,version]);
  async function run(action:()=>PromiseLike<{error:{message:string}|null}>,after?:()=>void) {
    if(busy)return;
    setBusy(true);setMessage("");
    try {
      const {error:err}=await action();
      setMessage(err?rpcError(err):"Alteração guardada.");
      if(!err){after?.();void list();}
    } catch {setMessage("Não foi possível guardar a alteração.");}
    finally {setBusy(false);}
  }
  const terminal = order?.status === "delivered" || order?.status === "cancelled";
  const shown = rows.filter(r=>(filter==="all"||(filter==="open"?!["delivered","cancelled"].includes(r.status):r.status===filter))&&r.order_code.toLowerCase().includes(search.toLowerCase().trim()));
  return <div className="mx-auto max-w-4xl space-y-4">
    <section className="card p-5"><h2 className="text-xl font-extrabold">Operações · Roque Track</h2><p className="mt-1 text-sm text-ink/65">Atribua encomendas e acompanhe a localização partilhada pelos motoboys. O cliente só vê a sua própria entrega.</p><Link href="/motoboy" className="mt-3 inline-block text-sm font-bold underline">Abrir painel do motoboy</Link></section>
    {message && <p role="status" className="card p-3 text-sm">{message}</p>}
    <details className="card p-4"><summary className="cursor-pointer font-bold">Gerir motoboys</summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={e=>{
        e.preventDefault();const f=e.currentTarget;const values=new FormData(f);
        void run(()=>sb.rpc("save_roque_rider",{p_email:values.get("email"),p_name:values.get("name"),p_active:values.get("active")==="on"}),()=>f.reset());
      }}>
        <label className="text-sm">Email da conta confirmada<input name="email" type="email" required className="input" /></label>
        <label className="text-sm">Nome do motoboy<input name="name" required maxLength={120} className="input" /></label>
        <label className="py-2 text-sm"><input name="active" type="checkbox" defaultChecked /> Conta activa</label><button disabled={busy} className="btn-primary">Guardar motoboy</button>
      </form>
      {!!riders.length && <ul className="mt-3 text-sm">{riders.map(r=><li key={r.user_id}>{r.name} · {r.active?"Activo":"Suspenso"}</li>)}</ul>}
    </details>
    <section className="card space-y-3 p-4">
      <h3 className="font-bold">Atribuição de entregas</h3>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void run(()=>sb.rpc("assign_roque_delivery",{p_order:orderId,p_rider:riderId}));}}>
        <label className="min-w-0 text-sm">Encomenda<select className="input max-w-full" required value={orderId} onChange={e=>setOrderId(e.target.value)}>
          <option value="">Escolher…</option>
          {order && !orders.some(o=>o.id===order.order_id) && <option value={order.order_id}>{order.order_code}</option>}
          {orders.map(o=><option key={o.id} value={o.id}>{o.code} · {o.contact_name}</option>)}
        </select></label>
        <label className="min-w-0 text-sm">Motoboy<select className="input max-w-full" required value={riderId} onChange={e=>setRiderId(e.target.value)}><option value="">Escolher…</option>{riders.filter(r=>r.active).map(r=><option key={r.user_id} value={r.user_id}>{r.name}</option>)}</select></label>
        <button disabled={busy||terminal} className="btn-primary">{order?"Reatribuir entrega":"Atribuir entrega"}</button>
        {order && !terminal && <button type="button" disabled={busy} className="btn-ghost text-red-700" onClick={()=>{if(window.confirm("Cancelar somente esta entrega? A encomenda e o pagamento não são cancelados."))void run(()=>sb.rpc("set_roque_delivery_status",{p_order:orderId,p_status:"cancelled"}));}}>Cancelar entrega</button>}
      </form>
    </section>
    <section className="card space-y-3 p-4">
      <div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold">Entregas</h3><span className="text-xs text-ink/65">{connected?"Ligação em tempo real":"Ligação a verificar"}</span></div>
      <div className="grid gap-2 sm:grid-cols-2"><input aria-label="Procurar por código" placeholder="Código da encomenda" className="input" value={search} onChange={e=>setSearch(e.target.value)} />
        <select aria-label="Filtrar por estado" className="input" value={filter} onChange={e=>setFilter(e.target.value)}><option value="open">Activas</option><option value="all">Todas</option><option value="en_route">Em rota</option><option value="delivered">Entregues</option><option value="cancelled">Canceladas</option></select></div>
      {!loaded ? <p className="text-sm">A carregar…</p> : error ? <p className="text-sm">Não foi possível actualizar as entregas.</p> : !shown.length ? <p className="text-sm text-ink/65">Nenhuma entrega neste filtro.</p> :
        <ul className="divide-y divide-line">{shown.map(r=><li key={r.order_id}><button type="button" aria-pressed={orderId===r.order_id} className="flex min-h-12 w-full flex-wrap justify-between gap-2 p-2 text-left text-sm hover:bg-mist" onClick={()=>setOrderId(r.order_id)}><b>{r.order_code}</b><span>{riders.find(x=>x.user_id===r.rider_id)?.name??"—"} · {DELIVERY_STATES[r.status]}</span></button></li>)}</ul>}
    </section>
    {order && <><RoqueTrackStatus key={orderId} orderId={orderId} />
      <details className="card p-4"><summary className="cursor-pointer font-bold">Histórico de localização</summary>
        {locations?.id===orderId&&locations.rows.length ? <ul className="mt-2 space-y-1 text-xs">{locations.rows.map(r=><li key={r.id} className="break-words">{deliveryTime(r.located_at)} · {r.latitude.toFixed(5)}, {r.longitude.toFixed(5)} · ±{Math.round(r.accuracy)} m</li>)}</ul> : <p className="mt-2 text-sm text-ink/65">Ainda sem posições.</p>}
      </details></>}
  </div>;
}

export default function RoqueTrackAdmin() {
  return <AdminShell roqueOnly><Dispatch /></AdminShell>;
}
