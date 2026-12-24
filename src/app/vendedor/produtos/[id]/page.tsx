"use client";

import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, X, Camera } from "lucide-react";
import { supabaseBrowser, uploadMedia } from "@/lib/supabase/client";
import { isNative, takePhoto } from "@/lib/native";
import { rpcError } from "@/lib/rpc-error";
import { slugify } from "@/lib/utils";
import type { Category } from "@/lib/types";
import { useMyStore } from "@/components/seller/use-my-store";
import { StoreGate } from "@/components/seller/store-gate";
import { useDraftFiles, useDraftState } from "@/lib/form-draft";
import { cutoutWhiteBackground } from "@/lib/images/cutout";
import { placeCoverFirst } from "@/lib/images/gallery-order";
import { cleanVariants, VariantEditor } from "@/components/seller/variant-editor";
import type { ProductVariant } from "@/lib/product-variants";

export default function ProductForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "novo";
  const router = useRouter();
  const { store } = useMyStore();
  const [cats, setCats] = useState<Category[]>([]);
  const [base, setBase] = useState({ name: "", brand: "", sku: "", price: "", compare_at_price: "", stock: "1", category_id: "", description: "", status: "active", specs: "", shipping_fee: "", delivery_time: "", video_url: "", sponsored: false, featured: false, audience: "unissexo", cutout: true });
  const [baseImages, setBaseImages] = useState<string[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const scope = `product.${store.id}.${id}`;
  const [draft, setF, clearFields] = useDraftState<typeof base | null>(scope, null);
  const [draftImages, setImages, clearImages] = useDraftState<string[] | null>(`${scope}.images`, null);
  const [draftId, setDraftId, clearId] = useDraftState(`${scope}.id`, "");
  const attachments = useDraftFiles(`${scope}.files`);
  const f = draft ?? base;
  const images = draftImages ?? baseImages;
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [productReady, setProductReady] = useState(isNew);

  useEffect(() => {
    const sb = supabaseBrowser();
    sb.from("categories").select("*").order("sort").then(({ data }) => setCats((data as Category[]) ?? []));
    if (!isNew) sb.from("products").select("*").eq("id", id).eq("store_id", store.id).maybeSingle().then(({ data: p }) => {
      if (!p) { setErr("Produto não encontrado na loja seleccionada."); return; }
      setBase({ name: p.name, brand: p.brand ?? "", sku: p.sku ?? "", price: String(p.price), compare_at_price: p.compare_at_price ? String(p.compare_at_price) : "", stock: String(p.stock),
        category_id: p.category_id ?? "", description: p.description ?? "", status: p.status, specs: Object.entries(p.specs ?? {}).map(([k, v]) => `${k}: ${v}`).join("\n"),
        shipping_fee: p.shipping_fee != null ? String(p.shipping_fee) : "", delivery_time: p.delivery_time ?? "", video_url: p.video_url ?? "", sponsored: !!p.sponsored, featured: !!p.featured, audience: p.audience ?? "unissexo", cutout: true });
      setBaseImages(p.images ?? []);
      setVariants(p.variants ?? []);
      setProductReady(true);
    });
  }, [id, isNew, store.id]);

  function addImages(files: FileList | File[] | null) {
    if (!files?.length || lock.current) return;
    void attachments.replace([...attachments.files, ...Array.from(files)].slice(0, 8 - images.length));
  }

  async function addPhoto() {
    setUp(true);
    try { const file = await takePhoto(); if (file) addImages([file]); }
    catch (e) { const m = (e as { message?: string }).message ?? ""; if (!/cancel/i.test(m)) setErr(rpcError(e as { message?: string })); }
    setUp(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!productReady || lock.current || up || !attachments.ready) return;
    if (!images.length && !attachments.files.length) { setErr("Adicione pelo menos uma fotografia."); return; }
    lock.current = true;
    setBusy(true); setErr(null);
    try {
    const submittedImages = [...new Set([...images, ...await Promise.all(attachments.files.map(async (file) => {
      const cut = f.cutout ? await cutoutWhiteBackground(file) : file;
      return uploadMedia(cut, "produtos", { preserveTransparency: cut !== file });
    }))])].slice(0, 8);
    const productId = isNew ? draftId || crypto.randomUUID() : id;
    if (isNew) setDraftId(productId);
    const specs = Object.fromEntries(f.specs.split("\n").map((l) => l.split(":")).filter((x) => x.length >= 2 && x[0].trim()).map(([k, ...v]) => [k.trim(), v.join(":").trim()]));
    const row = {
      name: f.name.trim(), brand: f.brand.trim() || null, sku: f.sku.trim() || null, price: Number(f.price), stock: Math.max(0, Number(f.stock) || 0),
      compare_at_price: f.compare_at_price ? Number(f.compare_at_price) : null, category_id: f.category_id || null, description: f.description.trim(), status: f.status, specs, images: submittedImages, variants: cleanVariants(variants, submittedImages),
      shipping_fee: f.shipping_fee ? Number(f.shipping_fee) : null, delivery_time: f.delivery_time.trim() || null, video_url: f.video_url.trim() || null, sponsored: f.sponsored, featured: f.featured, audience: f.audience,
    };
    const sb = supabaseBrowser();
    const write = (r: Record<string, unknown>) =>
      isNew
        ? sb.from("products").upsert({ ...r, id: productId, store_id: store.id, slug: `${slugify(f.name)}-${productId.slice(0, 8)}`, ...(store.is_official ? { admin_pinned_at: new Date().toISOString() } : {}) })
        : sb.from("products").update(r).eq("id", id).eq("store_id", store.id);
    let { error } = await write(row);
    // Colunas da migração 0020 ainda não aplicadas: grava sem elas para não bloquear o vendedor.
    if (error && /column|schema cache/i.test(error.message ?? "")) {
      const { shipping_fee: _a, delivery_time: _b, video_url: _c, ...legacy } = row;
      ({ error } = await write(legacy));
    }
    if (error) throw error;
    clearFields(); clearImages(); clearId(); await attachments.clear();
    router.push("/vendedor/produtos");
    } catch (error) { setErr(rpcError(error as { message?: string })); }
    finally { lock.current = false; setBusy(false); }
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-2xl pt-5">
      <StoreGate store={store}>
        <form onSubmit={save} className="card space-y-3 p-5">
          <h1 className="text-xl font-extrabold">{isNew ? "Novo produto" : "Editar produto"}</h1>
          <div>
            <p className="label">Fotografias</p>
            <p className="mb-2 text-sm text-ink/65">Adicione até 8 fotos reais do mesmo produto, de frente, de lado e de outros ângulos. A foto de capa é a primeira da galeria.</p>
            <div className="flex flex-wrap gap-2">
              {images.map((src, index) => (
                <div key={src} className="w-24 text-center">
                  <div className="relative mx-auto size-20">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`Foto ${index + 1}`} className="h-full w-full rounded-xl bg-mist object-contain" />
                    <button type="button" disabled={busy} aria-label={`Remover foto ${index + 1}`} onClick={() => setImages(images.filter((x) => x !== src))} className="absolute -right-1 -top-1 grid h-7 w-7 place-items-center rounded-full bg-neutral-950 text-white"><X className="h-3 w-3" /></button>
                  </div>
                  {index === 0 ? <p className="py-2 text-xs font-bold">Capa</p> :
                    <button type="button" disabled={busy} aria-label={`Usar foto ${index + 1} como capa`} onClick={() => setImages(placeCoverFirst(images, src))} className="min-h-8 text-xs font-semibold underline">Usar como capa</button>}
                </div>
              ))}
              {images.length + attachments.files.length < 8 && <label className="grid h-20 w-20 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-brand-200 text-brand-600">
                {up ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
              <input disabled={busy || up} type="file" accept="image/*" multiple aria-label="Adicionar fotografias" className="sr-only" onChange={(e) => { addImages(e.target.files); e.target.value = ""; }} />
              </label>}
              {isNative() && images.length + attachments.files.length < 8 && (
            <button type="button" disabled={busy || up} onClick={addPhoto} aria-label="Tirar fotografia" className="grid h-20 w-20 place-items-center rounded-xl border-2 border-dashed border-brand-200 text-brand-600"><Camera className="h-5 w-5" /></button>
              )}
            </div>
          </div>
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-brand-100 p-3 text-sm"><input type="checkbox" className="accent-brand-600" checked={f.cutout} onChange={(e) => setF({ ...f, cutout: e.target.checked })} /><span>Remover o fundo branco das fotos novas<span className="block text-xs text-ink/55">O produto fica recortado em cima da base. Fotos PNG já sem fundo mantêm a transparência.</span></span></label>
          <fieldset>
            <legend className="label">Universo</legend>
            <div className="grid grid-cols-3 rounded-full bg-neutral-900/[0.06] p-1 text-sm font-semibold">
              {([["masculino", "Masculino"], ["feminino", "Feminino"], ["unissexo", "Ambos"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={f.audience === value} onClick={() => setF({ ...f, audience: value })} className={`min-h-11 rounded-full transition ${f.audience === value ? "bg-white text-ink shadow-sm" : "text-ink/60"}`}>{label}</button>
              ))}
            </div>
            <p className="mt-1 text-xs text-ink/55">O produto é agrupado automaticamente no Universo escolhido; «Ambos» aparece nos dois.</p>
          </fieldset>
          <div><label className="label">Nome</label><input required value={f.name} onChange={set("name")} className="input" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Preço (Kz)</label><input required inputMode="numeric" value={f.price} onChange={set("price")} className="input" /></div>
            <div><label className="label">Preço antes (opcional)</label><input inputMode="numeric" value={f.compare_at_price} onChange={set("compare_at_price")} className="input" /></div>
            <div><label className="label">Stock</label><input required inputMode="numeric" value={f.stock} onChange={set("stock")} className="input" /></div>
            <div><label className="label">Categoria</label><select required value={f.category_id} onChange={set("category_id")} className="input"><option value="">Escolher…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="label">Marca</label><input value={f.brand} onChange={set("brand")} className="input" /></div>
            <div><label className="label">SKU</label><input value={f.sku} onChange={set("sku")} className="input" /></div>
          </div>
          <div><label className="label">Descrição</label><textarea value={f.description} onChange={set("description")} className="input min-h-24" /></div>
          <VariantEditor variants={variants} images={images} onChange={setVariants} />
          <div className="grid grid-cols-2 gap-3"><div><label className="label">Frete (Kz, 0 = grátis)</label><input inputMode="numeric" placeholder="Ex.: 1000" value={f.shipping_fee} onChange={set("shipping_fee")} className="input" /></div><div><label className="label">Prazo de entrega</label><input placeholder="Ex.: 2 a 5 dias úteis" value={f.delivery_time} onChange={set("delivery_time")} className="input" /></div></div>
          <div><label className="label">Vídeo do produto (URL opcional)</label><input type="url" inputMode="url" placeholder="https://… (YouTube ou MP4)" value={f.video_url} onChange={set("video_url")} className="input" /></div>
          <div className="grid gap-2 sm:grid-cols-2"><label className="flex items-center gap-2 rounded-xl border border-brand-100 p-3 text-sm"><input type="checkbox" className="accent-brand-600" checked={f.sponsored} onChange={(e) => setF({ ...f, sponsored: e.target.checked })} />Promover este produto (aparece como Patrocinado)</label><label className="flex items-center gap-2 rounded-xl border border-brand-100 p-3 text-sm"><input type="checkbox" className="accent-brand-600" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} />Destacar na página inicial</label></div>
          <div><label className="label">Especificações (uma por linha, ex.: Cor: Azul)</label><textarea value={f.specs} onChange={set("specs")} className="input min-h-20" /></div>
          <div><label className="label">Estado</label><select value={f.status} onChange={set("status")} className="input"><option value="active">Activo (visível)</option><option value="inactive">Inactivo</option><option value="draft">Rascunho</option></select></div>
          {attachments.files.length > 0 && <ul className="space-y-1 text-sm">{attachments.files.map((file, index) => <li key={index} className="flex items-center justify-between gap-2"><span className="truncate">{file.name}</span><button type="button" disabled={busy} className="underline" onClick={() => void attachments.replace(attachments.files.filter((_, i) => i !== index))}>Remover</button></li>)}</ul>}
          {(err || attachments.error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err || attachments.error}</p>}
          <button disabled={!productReady || busy || up || !attachments.ready} className="btn-primary h-12 w-full">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Guardar</button>
        </form>
      </StoreGate>
    </div>
  );
}
