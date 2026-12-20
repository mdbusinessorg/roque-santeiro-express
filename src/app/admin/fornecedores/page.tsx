"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { COST_FIELDS, landedPrice } from "@/lib/landed-cost";
import { kz } from "@/lib/utils";

type Supplier = { id: string; name: string; status: string; contact: string | null; location: string | null; reliability: string | null; verified_at: string | null };
type Product = { id: string; name: string; price: number; category_id: string | null; status: string };
type Costs = Partial<Record<typeof COST_FIELDS[number][0], number>> & {
  supplier_id?: string; supplier_sku?: string; target_margin?: number | null; availability?: string; moq?: number;
  lead_days?: number | null; checked_at?: string | null; exception_reason?: string | null;
};
type Offer = { id: string; retailer: string; source_url: string; price: number; checked_at: string };
type History = { id: number; previous_price: number; new_price: number; reason: string; changed_at: string };
type Source = { source_url: string; source_cost: number; supplier_name: string | null; source_checked_at: string | null };

const emptySupplier = { name: "", status: "unverified", contact: "", location: "", reliability: "", verified_at: null };
const availability = [["unknown","A confirmar"],["in_stock","Disponível"],["preorder","Sob encomenda"],["unavailable","Indisponível"]];

function Pricing() {
  const sb = supabaseBrowser();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<{id: string; name: string}[]>([]);
  const [margins, setMargins] = useState<Record<string, number>>({});
  const [supplier, setSupplier] = useState<Omit<Supplier, "id">>(emptySupplier);
  const [supplierId, setSupplierId] = useState("");
  const [query, setQuery] = useState("");
  const [productId, setProductId] = useState("");
  const [form, setForm] = useState<Costs | null>(null);
  const [price, setPrice] = useState("");
  const [publish, setPublish] = useState(false);
  const [exception, setException] = useState("");
  const [cat, setCat] = useState("");
  const [margin, setMargin] = useState("");
  const [source, setSource] = useState<Source | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [history, setHistory] = useState<History[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = products.find(p => p.id === productId);
  const inherited = margins[selected?.category_id ?? ""] ?? 0.25;
  const totals = landedPrice(form ?? {}, form?.target_margin ?? inherited);

  const lists = useCallback(async () => {
    const [s, p, c, m] = await Promise.all([
      sb.from("roque_suppliers").select("*").order("name"),
      sb.from("products").select("id,name,price,category_id,status,stores!inner(slug,is_official)").eq("stores.slug","roque-santeiro-express").eq("stores.is_official",true).order("name").limit(1000),
      sb.from("categories").select("id,name").order("name"),
      sb.from("roque_category_margins").select("*"),
    ]);
    const err = s.error ?? p.error ?? c.error ?? m.error;
    if (err) setMessage(rpcError(err));
    setSuppliers(s.data ?? []); setProducts(p.data ?? []); setCategories(c.data ?? []);
    setMargins(Object.fromEntries((m.data ?? []).map(r => [r.category_id, Number(r.target_margin)])));
  }, [sb]);
  const load = useCallback(async (id: string) => {
    const [c, r, h, o] = await Promise.all([
      sb.from("roque_product_costs").select("*").eq("product_id",id).maybeSingle(),
      sb.from("roque_product_sources").select("source_url,source_cost,supplier_name,source_checked_at").eq("product_id",id).maybeSingle(),
      sb.from("roque_price_history").select("id,previous_price,new_price,reason,changed_at").eq("product_id",id).order("changed_at",{ascending:false}).limit(20),
      sb.from("roque_competitor_offers").select("*").eq("product_id",id).order("checked_at",{ascending:false}).limit(20),
    ]);
    return { c,r,h,o };
  }, [sb]);
  useEffect(() => { void lists(); }, [lists]);
  useEffect(() => {
    if (!productId) return;
    let alive = true;
    void load(productId).then(({c,r,h,o}) => {
      if (!alive) return;
      const err = c.error ?? r.error ?? h.error ?? o.error;
      if (err) { setMessage(rpcError(err)); return; }
      setForm(c.data ?? {}); setSource(r.data); setHistory(h.data ?? []); setOffers(o.data ?? []); setException(c.data?.exception_reason ?? "");
    });
    return () => { alive = false; };
  }, [productId, load]);

  async function save(action: () => PromiseLike<{error: {message: string} | null}>, done: () => void) {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const {error} = await action();
      if (error) setMessage(rpcError(error)); else { setMessage("Alteração guardada."); done(); }
    } catch { setMessage("Não foi possível guardar a alteração."); }
    finally { setBusy(false); }
  }
  const patch = (values: Costs) => setForm(previous => ({ ...previous, ...values }));
  return <div className="mx-auto max-w-4xl space-y-4">
    <div className="card p-5"><h2 className="text-xl font-extrabold">Fornecedores e rentabilidade</h2><p className="mt-1 text-sm text-ink/65">Separe custos de aquisição e ofertas públicas. A publicação usa o custo total por unidade e a margem bruta configurada.</p></div>
    {message && <p role="status" className="card break-words p-3 text-sm">{message}</p>}
    <details className="card p-4"><summary className="cursor-pointer font-bold">Fornecedores</summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={e => {
        e.preventDefault();
        void save(() => supplierId ? sb.from("roque_suppliers").update(supplier).eq("id",supplierId) : sb.from("roque_suppliers").insert(supplier), () => { setSupplierId(""); setSupplier(emptySupplier); void lists(); });
      }}>
        <label className="text-sm">Registo<select className="input" value={supplierId} onChange={e => { const id=e.target.value; const item=suppliers.find(s=>s.id===id); setSupplierId(id); setSupplier(item ? {name:item.name,status:item.status,contact:item.contact,location:item.location,reliability:item.reliability,verified_at:item.verified_at} : emptySupplier); }}><option value="">Novo fornecedor</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="text-sm">Nome<input required className="input" value={supplier.name} onChange={e=>setSupplier({...supplier,name:e.target.value})} /></label>
        <label className="text-sm">Estado<select className="input" value={supplier.status} onChange={e=>setSupplier({...supplier,status:e.target.value})}><option value="unverified">Não verificado</option><option value="verified">Verificado</option><option value="suspended">Suspenso</option></select></label>
        <label className="text-sm">Verificado em<input required={supplier.status==="verified"} type="date" className="input" value={supplier.verified_at??""} onChange={e=>setSupplier({...supplier,verified_at:e.target.value||null})} /></label>
        {([["contact","Contacto"],["location","Localização"],["reliability","Histórico / fiabilidade"]] as const).map(([key,label])=><label key={key} className="text-sm">{label}<input className="input" value={supplier[key]??""} onChange={e=>setSupplier({...supplier,[key]:e.target.value})} /></label>)}
        <button disabled={busy} className="btn-primary self-end">Guardar fornecedor</button>
      </form>
    </details>
    <details className="card p-4"><summary className="cursor-pointer font-bold">Margens por categoria</summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={e=>{ e.preventDefault(); void save(()=>sb.rpc("save_roque_category_margin",{p_category:cat,p_target_margin:margin===""?null:Number(margin)/100}),()=>void lists()); }}>
        <label className="text-sm">Categoria<select required className="input" value={cat} onChange={e=>{setCat(e.target.value); setMargin(margins[e.target.value]==null?"":String(margins[e.target.value]*100));}}><option value="">Escolher…</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="text-sm">Margem (%)<input className="input" type="number" min="0" max="99.99" step="0.01" placeholder="Padrão: 25%" value={margin} onChange={e=>setMargin(e.target.value)} /></label>
        <button disabled={busy} className="btn-primary">Guardar margem</button>
      </form>
    </details>
    <section className="card space-y-3 p-4">
      <h3 className="font-bold">Ficha de custo por produto</h3>
      <label className="block text-sm">Procurar na Roque<input className="input" value={query} onChange={e=>setQuery(e.target.value)} /></label>
      <label className="block min-w-0 text-sm">Produto<select className="input max-w-full" value={productId} onChange={e=>{
        const p=products.find(x=>x.id===e.target.value); setProductId(e.target.value); setForm(null); setSource(null); setHistory([]); setOffers([]); setPrice(p?String(p.price):""); setPublish(p?.status==="active");
      }}><option value="">Escolher…</option>{products.filter(p=>p.id===productId||p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      {productId && !form && <p className="text-sm text-ink/65">A carregar a ficha…</p>}
      {form && <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{ e.preventDefault(); void save(()=>sb.rpc("save_roque_landed_cost",{p_product:productId,p_terms:form,p_price:Number(price),p_publish:publish,p_exception:exception||null}),()=>{ void lists(); void load(productId).then(({h})=>setHistory(h.data??[])); }); }}>
        {source && <p className="rounded-xl bg-mist p-3 text-sm sm:col-span-2">Referência pública (não é custo de aquisição): <a className="font-semibold underline" href={source.source_url} target="_blank" rel="noreferrer">{source.supplier_name ?? "Listagem original"} · {kz(source.source_cost)}</a>{source.source_checked_at && ` · ${source.source_checked_at.slice(0,10)}`}</p>}
        <label className="text-sm">Fornecedor<select className="input" required value={form.supplier_id??""} onChange={e=>patch({supplier_id:e.target.value})}><option value="">Escolher…</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="text-sm">SKU do fornecedor<input className="input" required value={form.supplier_sku??""} onChange={e=>patch({supplier_sku:e.target.value})} /></label>
        {COST_FIELDS.map(([key,label])=><label key={key} className="text-sm">{label} (Kz)<input required={key==="supplier_cost"} type="number" min={key==="supplier_cost"?"0.01":"0"} step="0.01" className="input" value={form[key]??""} onChange={e=>patch({[key]:e.target.value?Number(e.target.value):undefined})} /></label>)}
        <label className="text-sm">Disponibilidade<select className="input" value={form.availability??"unknown"} onChange={e=>patch({availability:e.target.value})}>{availability.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="text-sm">Quantidade mínima<input type="number" min="1" className="input" value={form.moq??1} onChange={e=>patch({moq:Number(e.target.value)||1})} /></label>
        <label className="text-sm">Prazo em dias<input type="number" min="0" className="input" value={form.lead_days??""} onChange={e=>patch({lead_days:e.target.value?Number(e.target.value):null})} /></label>
        <label className="text-sm">Condições verificadas em<input type="date" className="input" value={form.checked_at??""} onChange={e=>patch({checked_at:e.target.value||null})} /></label>
        <label className="text-sm">Margem do produto (%)<input type="number" min="0" max="99.99" step="0.01" placeholder={String(inherited*100)} className="input" value={form.target_margin==null?"":Math.round(form.target_margin*10000)/100} onChange={e=>patch({target_margin:e.target.value?Number(e.target.value)/100:null})} /></label>
        <p className="rounded-xl bg-mist p-3 text-sm sm:col-span-2">Custo total: <b>{kz(totals.cost)}</b> · Preço mínimo: <b>{totals.minimum==null?"—":kz(totals.minimum)}</b></p>
        <label className="text-sm">Preço de venda (Kz)<input type="number" required min="0.01" step="0.01" className="input" value={price} onChange={e=>setPrice(e.target.value)} /></label>
        <label className="self-end py-2 text-sm"><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)} /> Publicar produto</label>
        <label className="text-sm sm:col-span-2">Justificação para aprovar este preço como excepção (opcional)<input className="input" value={exception} onChange={e=>setException(e.target.value)} /></label>
        <button disabled={busy} className="btn-primary sm:col-span-2">Guardar ficha e preço</button>
      </form>}
    </section>
    {form && <section className="card space-y-3 p-4">
      <h3 className="font-bold">Ofertas da concorrência</h3>
      <form className="grid gap-2 sm:grid-cols-2" onSubmit={e=>{e.preventDefault(); const f=e.currentTarget; const values=new FormData(f); void save(()=>sb.from("roque_competitor_offers").insert({product_id:productId,retailer:values.get("retailer"),source_url:values.get("source_url"),price:Number(values.get("price")),checked_at:values.get("checked_at")}),()=>{f.reset();void load(productId).then(({o})=>setOffers(o.data??[]));});}}>
        <label className="text-sm">Retalhista<input className="input" name="retailer" required /></label><label className="text-sm">URL da oferta<input className="input" type="url" name="source_url" required /></label>
        <label className="text-sm">Preço observado (Kz)<input className="input" name="price" type="number" min="0.01" step="0.01" required /></label><label className="text-sm">Data de observação<input className="input" name="checked_at" type="date" required /></label>
        <button disabled={busy} className="btn-ghost">Registar oferta</button>
      </form>
      <ul className="space-y-1 text-sm">{offers.map(o=><li key={o.id}><a className="break-words underline" href={o.source_url} target="_blank" rel="noreferrer">{o.retailer}</a> · {kz(o.price)} · {o.checked_at}</li>)}</ul>
      <h3 className="font-bold">Histórico de preços</h3>
      {!history.length && <p className="text-sm text-ink/60">Nenhuma alteração registada.</p>}
      <ul className="space-y-1 text-sm">{history.map(h=><li key={h.id}>{h.changed_at.slice(0,10)} · {kz(h.previous_price)} → {kz(h.new_price)} · {h.reason}</li>)}</ul>
    </section>}
  </div>;
}

export default function SupplierPage() {
  return <AdminShell roqueOnly><Pricing /></AdminShell>;
}
