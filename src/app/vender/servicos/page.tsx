"use client";

import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import Link from "@/components/ui/native-link";
import { useAuth } from "@/lib/auth";
import { rpcError } from "@/lib/rpc-error";
import { SERVICE_CATEGORIES, VENUE_DAYS } from "@/lib/services";
import { supabaseBrowser, uploadMedia } from "@/lib/supabase/client";
import { PROVINCES, slugify, STORE_STATUS } from "@/lib/utils";

type Application = { name: string; status: string; admin_note: string | null };

export default function VenueApplicationPage() {
  const { user, loading } = useAuth();
  const [days, setDays] = useState([1, 2, 3, 4, 5, 6]);
  const [services, setServices] = useState([0]);
  const nextService = useRef(1);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [application, setApplication] = useState<Application | null>();
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let current = true;
    supabaseBrowser().from("stores").select("name,status,admin_note").eq("owner_id", userId)
      .eq("store_type", "servicos").order("created_at", { ascending: false }).limit(1).maybeSingle()
      .then(({ data, error }) => {
        if (!current) return;
        if (error) setError(rpcError(error));
        else setApplication(data);
      });
    return () => { current = false; };
  }, [userId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || lock.current) return;
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const image = async (entry: FormDataEntryValue | null) =>
      entry instanceof File && entry.size ? uploadMedia(entry, "espacos") : null;
    const gallery = data.getAll("gallery").filter((file): file is File => file instanceof File && !!file.size);
    const from = value("opening_from"), until = value("opening_until");
    const minute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    if (!days.length || from >= until) return setError("Escolha os dias e um horário de abertura válido.");
    if (gallery.length > 8) return setError("Seleccione no máximo 8 fotografias para a galeria.");
    if (services.some(id => Number(value(`duration-${id}`)) > minute(until) - minute(from))) return setError("A duração de cada serviço deve caber no horário do espaço.");
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const [banner, logo, photos, items] = await Promise.all([
        image(data.get("cover")), image(data.get("logo")), Promise.all(gallery.map(image)),
        Promise.all(services.map(async id => {
          const photo = await image(data.get(`photo-${id}`));
          return { name: value(`name-${id}`), category: value(`category-${id}`), price: Number(value(`price-${id}`)),
            duration_minutes: Number(value(`duration-${id}`)), description: value(`description-${id}`), images: photo ? [photo] : [] };
        })),
      ]);
      const name = value("venue_name");
      const { error } = await supabaseBrowser().rpc("submit_service_venue", { p_venue: {
        name, slug: `${slugify(name) || "espaco"}-${crypto.randomUUID().slice(0, 8)}`, venue_type: value("venue_type"),
        whatsapp: value("whatsapp").replace(/\D/g, "").replace(/^00/, "").replace(/^(9\d{8})$/, "244$1"),
        province: value("province"), city: value("city"), address: value("address"), description: value("description"),
        banner_url: banner, logo_url: logo, gallery: photos, opening_days: days, opening_from: from, opening_until: until,
      }, p_services: items });
      if (error) throw error;
      setApplication({ name, status: "pending", admin_note: null });
    } catch (error) { setError(rpcError(error as { message?: string })); }
    finally { lock.current = false; setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 pt-4">
      <nav aria-label="Tipo de candidatura" className="grid grid-cols-2 gap-2">
        <Link href="/vender" className="btn-ghost min-h-12 justify-center text-center">Loja de produtos</Link>
        <span aria-current="page" className="btn-primary min-h-12 justify-center text-center">Espaço de serviços</span>
      </nav>
      <header className="rounded-[1.6rem] bg-neutral-950 p-5 text-white sm:p-7">
        <h1 className="text-2xl font-extrabold sm:text-3xl">Abra o seu espaço de serviços</h1>
        <p className="mt-2 text-sm text-white/80">Crie a sua página e receba pedidos de marcação. Depois de aprovada, a página é publicada com os serviços e horários indicados.</p>
      </header>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? <div className="skeleton h-40" /> : !user ? (
        <div className="card p-5">
          <p>Crie uma conta ou inicie sessão para enviar a sua candidatura.</p>
          <Link href="/entrar?next=/vender/servicos" className="btn-primary mt-3 min-h-12">Entrar / Registar</Link>
        </div>
      ) : application === undefined ? !error && <div className="skeleton h-40" /> : application ? (
        <div className="card space-y-2 p-5" role="status">
          <h2 className="font-bold">{application.name}</h2>
          <p>Estado: <strong>{STORE_STATUS[application.status]}</strong></p>
          {application.admin_note && <p>{application.admin_note}</p>}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <fieldset disabled={busy} className="card grid min-w-0 gap-3 p-4 sm:grid-cols-2 sm:p-5">
            <h2 className="text-lg font-extrabold sm:col-span-2">Dados e fotografias</h2>
            <label className="label">Nome do espaço<input className="input" name="venue_name" required maxLength={100} /></label>
            <label className="label">Tipo de espaço<select className="input" name="venue_type">{categories()}</select></label>
            <label className="label">WhatsApp<input className="input" name="whatsapp" type="tel" required maxLength={24} placeholder="+244 …" /></label>
            <label className="label">Província<select className="input" name="province" defaultValue="Luanda">{PROVINCES.map(p => <option key={p}>{p}</option>)}</select></label>
            <label className="label">Cidade ou município<input className="input" name="city" required maxLength={100} /></label>
            <label className="label">Morada<input className="input" name="address" required maxLength={240} /></label>
            <label className="label sm:col-span-2">Descrição do espaço <span className="font-normal">(opcional)</span><textarea name="description" className="input min-h-20" maxLength={2000} /></label>
            <label className="label min-w-0">Foto de capa<input className="input min-h-12" name="cover" type="file" accept="image/*" required /></label>
            <label className="label min-w-0">Logótipo <span className="font-normal">(opcional)</span><input className="input min-h-12" name="logo" type="file" accept="image/*" /></label>
            <label className="label min-w-0 sm:col-span-2">Galeria <span className="font-normal">(até 8 fotografias)</span><input className="input min-h-12" name="gallery" type="file" accept="image/*" multiple /></label>
          </fieldset>
          <fieldset disabled={busy} className="card min-w-0 space-y-3 p-4 sm:p-5">
            <h2 className="text-lg font-extrabold">Horário de funcionamento</h2>
            <p className="text-sm text-ink/70">Selecciona os dias de abertura. Horas locais de Luanda.</p>
            <div className="flex flex-wrap gap-2">
              {VENUE_DAYS.map((day, i) => <label key={day} className="flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-200 px-2 text-sm">
                <input type="checkbox" checked={days.includes(i + 1)} onChange={e => setDays(e.target.checked ? [...days, i + 1] : days.filter(d => d !== i + 1))} />{day}
              </label>)}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="label min-w-0">Abre às<input className="input min-w-0" type="time" name="opening_from" defaultValue="09:00" required /></label>
              <label className="label min-w-0">Fecha às<input className="input min-w-0" type="time" name="opening_until" defaultValue="18:00" required /></label>
            </div>
          </fieldset>
          <fieldset disabled={busy} className="card min-w-0 space-y-3 p-4 sm:p-5">
            <h2 className="text-lg font-extrabold">Serviços para marcação</h2>
            {services.map((id, i) => <div key={id} className="grid gap-3 rounded-2xl border border-neutral-200 p-3 sm:grid-cols-2">
              <div className="flex items-center justify-between sm:col-span-2"><h3 className="font-bold">Serviço {i + 1}</h3>
                {services.length > 1 && <button type="button" className="btn-ghost min-h-11" aria-label={`Remover serviço ${i + 1}`} onClick={() => setServices(services.filter(s => s !== id))}>Remover</button>}
              </div>
              <label className="label">Nome<input className="input" name={`name-${id}`} required maxLength={100} /></label>
              <label className="label">Categoria<select className="input" name={`category-${id}`}>{categories()}</select></label>
              <label className="label">Preço (Kz)<input className="input" name={`price-${id}`} type="number" min="0" max="999999999999.99" step="0.01" required /></label>
              <label className="label">Duração (min.)<input className="input" name={`duration-${id}`} type="number" min="5" max="720" defaultValue={30} required /></label>
              <label className="label sm:col-span-2">Descrição<textarea className="input min-h-20" name={`description-${id}`} required maxLength={2000} /></label>
              <label className="label min-w-0 sm:col-span-2">Foto <span className="font-normal">(opcional)</span><input className="input min-h-12" name={`photo-${id}`} type="file" accept="image/*" /></label>
            </div>)}
            {services.length < 12 && <button type="button" className="btn-ghost min-h-12" onClick={() => setServices([...services, nextService.current++])}><Plus aria-hidden className="size-4" />Adicionar serviço</button>}
          </fieldset>
          <label className="flex items-center gap-2 px-1 text-sm"><input type="checkbox" required disabled={busy} />Aceito os termos de vendedor e a comissão da plataforma.</label>
          {error && <p className="text-sm text-red-700">{error}</p>}
          <button className="btn-primary min-h-12 w-full justify-center" disabled={busy}>{busy ? "A enviar candidatura…" : "Enviar candidatura"}</button>
        </form>
      )}
    </div>
  );
}

function categories() {
  return Object.entries(SERVICE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>);
}
