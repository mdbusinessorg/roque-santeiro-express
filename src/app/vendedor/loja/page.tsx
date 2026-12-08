"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { supabaseBrowser, uploadMedia } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { DELIVERY, PROVINCES } from "@/lib/utils";
import { useMyStore } from "@/components/seller/use-my-store";
import { SellerNav } from "@/components/seller/seller-nav";
import { StoreGate } from "@/components/seller/store-gate";
import { useDraftFiles, useDraftState } from "@/lib/form-draft";

export default function StoreProfile() {
  const { store, reload } = useMyStore();
  const [base, setBase] = useState({ name: "", description: "", phone: "", whatsapp: "", email: "", province: "Luanda", city: "", address: "", website: "", video_url: "" });
  const [draft, setF, clearProfile] = useDraftState<typeof base | null>(`store.${store.id}`, null);
  const [draftMethods, setMethods, clearMethods] = useDraftState<string[] | null>(`store.${store.id}.delivery`, null);
  const logoDraft = useDraftFiles(`store.${store.id}.logo`);
  const bannerDraft = useDraftFiles(`store.${store.id}.banner`);
  const [logo] = logoDraft.files;
  const [banner] = bannerDraft.files;
  const f = draft ?? base;
  const methods = draftMethods ?? store.delivery_methods;
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!store) return;
    setBase({ name: store.name, description: store.description ?? "", phone: store.phone ?? "", whatsapp: store.whatsapp ?? "", email: store.email ?? "", province: store.province ?? "Luanda", city: store.city ?? "", address: store.address ?? "", website: store.website ?? "", video_url: store.video_url ?? "" });
  }, [store]);

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!store || lock.current || !logoDraft.ready || !bannerDraft.ready) return;
    lock.current = true;
    setBusy(true); setMsg(null);
    try {
      const [logo_url, banner_url] = await Promise.all([logo ? uploadMedia(logo, "lojas") : store.logo_url, banner ? uploadMedia(banner, "lojas") : store.banner_url]);
      const payload = { ...f, website: f.website.trim() || null, logo_url, banner_url, video_url: f.video_url.trim() || null, delivery_methods: methods.length ? methods : ["seller"] };
      let { error } = await supabaseBrowser().from("stores").update(payload).eq("id", store.id);
      // Coluna video_url da migração 0020 ainda não aplicada: grava sem ela.
      if (error && /column|schema cache/i.test(error.message ?? "")) {
        const { video_url: _v, ...legacy } = payload;
        ({ error } = await supabaseBrowser().from("stores").update(legacy).eq("id", store.id));
      }
      if (error) throw error;
      clearProfile(); clearMethods(); await Promise.all([logoDraft.clear(), bannerDraft.clear()]);
      setMsg("Perfil guardado."); await reload();
    } catch (err) { setMsg(rpcError(err as { message?: string })); }
    finally { lock.current = false; setBusy(false); }
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="pt-5">
      <StoreGate store={store}>
        <SellerNav />
        <form onSubmit={save} className="card mx-auto max-w-2xl space-y-3 p-5">
          <h1 className="text-xl font-extrabold">Perfil da loja</h1>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label">Nome</label><input required value={f.name} onChange={set("name")} className="input" /></div>
            <div><label className="label">Telefone</label><input value={f.phone} onChange={set("phone")} className="input" /></div>
            <div><label className="label">WhatsApp</label><input value={f.whatsapp} onChange={set("whatsapp")} className="input" /></div>
            <div><label className="label">Email</label><input type="email" value={f.email} onChange={set("email")} className="input" /></div>
            <div><label className="label">Província</label><select value={f.province} onChange={set("province")} className="input">{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></div>
            <div><label className="label">Município</label><input value={f.city} onChange={set("city")} className="input" /></div>
            <div><label className="label">Endereço</label><input value={f.address} onChange={set("address")} className="input" /></div>
          </div>
          <div><label className="label">Descrição</label><textarea value={f.description} onChange={set("description")} className="input min-h-24" /></div>
          <div><label className="label">Site oficial (opcional)</label><input type="url" inputMode="url" placeholder="https://www.minhaloja.ao" value={f.website} onChange={set("website")} className="input" /></div>
          <div><label className="label">Vídeo da loja (URL opcional — YouTube ou MP4)</label><input type="url" inputMode="url" placeholder="https://…" value={f.video_url} onChange={set("video_url")} className="input" /></div>
          <div>
            <label className="label">Métodos de entrega</label>
            {Object.entries(DELIVERY).map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="accent-brand-600" checked={methods.includes(k)} onChange={(e) => setMethods(e.target.checked ? [...methods, k] : methods.filter((m) => m !== k))} />{l}</label>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="btn-ghost cursor-pointer"><Upload className="h-4 w-4" />{logo ? logo.name : "Alterar logo"}<input disabled={busy} type="file" accept="image/*" className="hidden" onChange={(e) => void logoDraft.replace(Array.from(e.target.files ?? []))} /></label>
            <label className="btn-ghost cursor-pointer"><Upload className="h-4 w-4" />{banner ? banner.name : "Foto de capa"}<input disabled={busy} type="file" accept="image/*" className="hidden" onChange={(e) => void bannerDraft.replace(Array.from(e.target.files ?? []))} /></label>
            {logo && <button type="button" disabled={busy} className="text-sm underline" onClick={() => void logoDraft.clear()}>Remover logo novo</button>}
            {banner && <button type="button" disabled={busy} className="text-sm underline" onClick={() => void bannerDraft.clear()}>Remover capa nova</button>}
          </div>
          {(logoDraft.error || bannerDraft.error) && <p role="alert" className="text-sm text-red-700">{logoDraft.error || bannerDraft.error}</p>}
          {msg && <p className="rounded-xl bg-brand-50 p-3 text-sm">{msg}</p>}
          <button disabled={busy || !logoDraft.ready || !bannerDraft.ready} className="btn-primary h-12 w-full">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Guardar</button>
        </form>
      </StoreGate>
    </div>
  );
}
