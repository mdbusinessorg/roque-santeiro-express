"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Camera, ImagePlus, Plus, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { BANNER_LIMITS, DEVICE_HERO, HOME_MERCHANDISING_KEY, parseHomeMerchandising, validBanner, type HomeBanner, type HomeMerchandising } from "@/lib/home-merchandising";
import { useDraftFiles, useDraftState } from "@/lib/form-draft";
import { Skeleton, Toast } from "@/components/ui/feedback";
import { isNative, takePhoto } from "@/lib/native";
import { rpcError } from "@/lib/rpc-error";
import { supabaseBrowser, uploadMedia } from "@/lib/supabase/client";

type Group = keyof HomeMerchandising;
const groups: { id: Group; label: string }[] = [{ id: "hero", label: "Hero da página inicial" }, { id: "highlights", label: "Destaques da página inicial" }];
const fields: { key: "title" | "subtitle" | "alt" | "href" | "cta"; label: string; limit: number; required: boolean }[] = [
  { key: "title", label: "Título", limit: 64, required: true },
  { key: "subtitle", label: "Subtítulo", limit: 96, required: false },
  { key: "alt", label: "Descrição da imagem", limit: 120, required: true },
  { key: "href", label: "Link no site", limit: 240, required: true },
  { key: "cta", label: "Texto do botão", limit: 32, required: true },
];

function BannerEditor() {
  const [base, setBase] = useState<HomeMerchandising | null>(null);
  const [draft, setBanners, clearBanners] = useDraftState<HomeMerchandising | null>("highlights", null);
  const [target, setTarget, clearTarget] = useDraftState<{ group: Group; id: string } | null>("highlights.target", null);
  const pending = useDraftFiles("highlights.photo");
  const banners = draft ?? base;
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const [working, setWorking] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    void supabaseBrowser().from("settings").select("value").eq("key", HOME_MERCHANDISING_KEY).maybeSingle().then(({ data, error }) => {
      if (!active) return;
      if (error) setMessage({ text: rpcError(error), error: true });
      else setBase(parseHomeMerchandising(data?.value));
    });
    return () => { active = false; };
  }, []);

  function change(group: Group, update: (rows: HomeBanner[]) => HomeBanner[]) {
    if (banners) setBanners({ ...banners, [group]: update(banners[group]) });
  }
  function update(group: Group, id: string, value: Partial<HomeBanner>) {
    change(group, (rows) => rows.map((row) => row.id === id ? { ...row, ...value } : row));
  }
  function move(group: Group, index: number, step: number) {
    change(group, (rows) => {
      const next = [...rows];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });
  }

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    setMessage(undefined);
    try { await action(); }
    catch (e) { if (!(e instanceof Error && /cancel/i.test(e.message))) setMessage({ text: rpcError(e as { message?: string }), error: true }); }
    finally { lock.current = false; setWorking(false); }
  }

  function picture(group: Group, id: string, pick: () => Promise<File | null>) {
    void run(async () => {
      const file = await pick();
      if (!file) return;
      if (!file.size || file.size > 8 * 1024 * 1024) throw new Error("Seleccione uma imagem até 8 MB.");
      setTarget({ group, id });
      await pending.replace([file]);
      await sendPicture(group, id, file);
    });
  }

  async function sendPicture(group: Group, id: string, file: File) {
    update(group, id, { image: await uploadMedia(file, "destaques", { preserveTransparency: group === "hero" }) });
    await pending.clear(); setTarget(null); clearTarget();
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!banners || !pending.ready || pending.files.length) return;
    if (Object.values(banners).flat().some((banner) => !validBanner(banner))) {
      setMessage({ text: "Cada cartão precisa de imagem, título, descrição da imagem, botão e link interno (ex.: /lojas).", error: true });
      return;
    }
    void run(async () => {
      const { error } = await supabaseBrowser().from("settings").upsert({ key: HOME_MERCHANDISING_KEY, value: banners });
      if (error) throw error;
      setBase(banners);
      clearBanners();
      setMessage({ text: "Destaques guardados. A página inicial pode demorar até um minuto a actualizar." });
    });
  }

  if (!banners) return message ? <p role="alert" className="card p-4 text-red-700">{message.text}</p> : <Skeleton className="h-48" />;
  return (
    <form onSubmit={save} className="max-w-4xl space-y-5">
      <p className="text-sm text-ink/65">Personalize os cartões da página inicial. Sem cartões personalizados, o hero mostra a composição de tecnologia e os produtos do catálogo.</p>
      {target && pending.files[0] && <div className="card flex flex-wrap items-center gap-2 p-3 text-sm">
        <span>Imagem por carregar: {pending.files[0].name}</span>
        <button type="button" disabled={working || !banners[target.group].some((item) => item.id === target.id)} onClick={() => void run(() => sendPicture(target.group, target.id, pending.files[0]))} className="btn-ghost">Retomar</button>
        <button type="button" disabled={working} onClick={() => void run(async () => { await pending.clear(); setTarget(null); clearTarget(); })} className="btn-ghost">Descartar imagem</button>
      </div>}
      {pending.error && <p role="alert" className="text-sm text-red-700">{pending.error}</p>}
      <fieldset disabled={working} className="space-y-5 disabled:opacity-60">
        {groups.map(({ id, label }) => (
          <section key={id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">{label}</h2>
              {id === "hero" && !banners.hero.length && <button type="button" className="btn-ghost min-h-11" onClick={() => change("hero", () => [DEVICE_HERO])}>Editar hero de tecnologia</button>}
              <button type="button" disabled={banners[id].length >= BANNER_LIMITS[id]} className="btn-ghost min-h-11"
                onClick={() => change(id, (rows) => [...rows, { id: crypto.randomUUID(), title: "", subtitle: "", href: "", image: "", alt: "", cta: "Ver produtos" }])}>
                <Plus className="h-4 w-4" /> Adicionar cartão
              </button>
            </div>
            {banners[id].map((banner, index) => (
              <div key={banner.id} className="card grid gap-4 p-4 sm:grid-cols-[minmax(0,10rem)_1fr]">
                <div className="space-y-2">
                  {banner.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={banner.image} alt={banner.alt} className="aspect-video w-full rounded-xl bg-mist object-contain" />
                  )}
                  <label className="btn-ghost min-h-11 w-full cursor-pointer has-[:focus-visible]:outline-2"><ImagePlus className="h-4 w-4" /> Galeria
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) picture(id, banner.id, async () => file); }} />
                  </label>
                  <label className="btn-ghost min-h-11 w-full cursor-pointer has-[:focus-visible]:outline-2"
                    onClick={(event) => { if (isNative()) { event.preventDefault(); picture(id, banner.id, takePhoto); } }}>
                    <Camera className="h-4 w-4" /> Câmara
                    <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) picture(id, banner.id, async () => file); }} />
                  </label>
                </div>
                <div className="grid content-start gap-3 sm:grid-cols-2">
                  {fields.map(({ key, label: name, limit, required }) => (
                    <label key={key} className="block"><span className="label">{name}</span>
                      <input value={banner[key]} maxLength={limit} required={required} className="input" placeholder={key === "href" ? "/lojas" : undefined}
                        onChange={(e) => update(id, banner.id, { [key]: e.target.value })} />
                    </label>
                  ))}
                  <div className="flex items-end gap-2">
                    <button type="button" disabled={index === 0} onClick={() => move(id, index, -1)} className="btn-ghost h-11 px-3" aria-label="Mover para cima"><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" disabled={index + 1 === banners[id].length} onClick={() => move(id, index, 1)} className="btn-ghost h-11 px-3" aria-label="Mover para baixo"><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" onClick={() => change(id, (rows) => rows.filter((row) => row.id !== banner.id))} className="btn-ghost h-11 px-3 text-red-700" aria-label="Retirar cartão"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
            ))}
          </section>
        ))}
        <button disabled={!pending.ready || Boolean(pending.files.length)} className="btn-primary h-12 w-full sm:w-auto">{working ? "A guardar…" : "Guardar destaques"}</button>
      </fieldset>
      {message && <Toast error={message.error} onClose={() => setMessage(undefined)}>{message.text}</Toast>}
    </form>
  );
}

export default function AdminHighlights() {
  return <AdminShell roqueOnly><BannerEditor /></AdminShell>;
}
