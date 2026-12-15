"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { useDraftFiles, useDraftState, useFormFields } from "@/lib/form-draft";
import { Skeleton, Toast } from "@/components/ui/feedback";
import { rpcError } from "@/lib/rpc-error";
import { bookingWhatsApp, isMissingServiceSchema, SERVICE_CATEGORIES, slotDate } from "@/lib/services";
import { supabaseBrowser, uploadMedia } from "@/lib/supabase/client";
import { kz } from "@/lib/utils";

type Shop = { id: string; name: string; store_type: string; whatsapp: string | null; address: string | null; gallery: string[]; gallery_credits: string | null };
type Service = { id: string; store_id: string; name: string; price: number; duration_minutes: number; active: boolean };
type Booking = { id: string; customer_name: string; customer_phone: string; status: "pending" | "confirmed" | "cancelled";
  service_slots: { starts_at: string; services: { name: string; store_id: string } } };
const label = { pending: "Pendente", confirmed: "Confirmada", cancelled: "Cancelada" };

type RunAction = (run: () => Promise<void>, done: string) => Promise<void>;

function VenueEditor({ shop, busy, action }: { shop: Shop; busy: boolean; action: RunAction }) {
  const [gallery, setGallery] = useState(shop.gallery);
  const [files, setFiles] = useState<File[]>([]);
  const [revision, setRevision] = useState(0);

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const whatsapp = String(values.get("whatsapp")).replace(/\D/g, "");
    const address = String(values.get("address")).trim();
    const credits = String(values.get("credits")).trim();
    void action(async () => {
      if (whatsapp && !/^[1-9]\d{6,14}$/.test(whatsapp)) throw new Error("Introduza um número WhatsApp válido com indicativo internacional.");
      if (gallery.length + files.length > 12) throw new Error("Seleccione até 12 fotografias no total.");
      const photos = [...new Set([...gallery, ...await Promise.all(files.map(file => uploadMedia(file, "servicos/galeria")))])];
      const { error } = await supabaseBrowser().from("stores").update({ whatsapp: whatsapp || null, address: address || null, gallery: photos, gallery_credits: credits || null }).eq("id", shop.id).select("id").single();
      if (error) throw error;
      setGallery(photos);
      setFiles([]);
      setRevision(n => n + 1);
    }, "Dados do espaço guardados.");
  }

  return (
    <form onSubmit={save} className="card p-4">
      <fieldset disabled={busy} className="space-y-3">
        <h2 className="text-lg font-bold">Página do espaço</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="label">WhatsApp do responsável</span><input name="whatsapp" type="tel" maxLength={25} defaultValue={shop.whatsapp ?? ""} placeholder="+244 9XX XXX XXX" className="input" /></label>
          <label className="block"><span className="label">Morada</span><input name="address" defaultValue={shop.address ?? ""} maxLength={300} className="input" /></label>
        </div>
        {gallery.length > 0 && <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {gallery.map((url, index) => <li key={`${url}-${index}`} className="overflow-hidden rounded-xl bg-mist">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="aspect-square w-full object-cover" />
            <button type="button" aria-label={`Remover fotografia ${index + 1}`} className="min-h-10 w-full px-2 text-xs font-semibold" onClick={() => setGallery(items => items.filter((_, i) => i !== index))}>Remover</button>
          </li>)}
        </ul>}
        <label className="block"><span className="label">Adicionar fotografias à galeria (até 12 no total)</span><input key={revision} type="file" accept="image/*" multiple className="input" onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label>
        <label className="block"><span className="label">Créditos da galeria (autores, fontes e licenças)</span><textarea name="credits" defaultValue={shop.gallery_credits ?? ""} maxLength={5000} className="input min-h-24" /></label>
        <button className="btn-primary min-h-11">Guardar página do espaço</button>
      </fieldset>
    </form>
  );
}

function ServicesEditor() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [savedShop, setShopId] = useDraftState("services.store", "");
  const [services, setServices] = useState<Service[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const lock = useRef(false);
  const shopId = shops.some((shop) => shop.id === savedShop) ? savedShop : shops[0]?.id ?? "";
  const serviceDraft = useFormFields(`services.${shopId}.details`);
  const slotDraft = useFormFields(`services.${shopId}.slot`);
  const photos = useDraftFiles(`services.${shopId}.photos`);
  const [serviceId, setServiceId, clearServiceId] = useDraftState(`services.${shopId}.id`, "");

  const load = useCallback(async () => {
    const db = supabaseBrowser();
    const [sh, svc, appt] = await Promise.all([
      db.from("stores").select("id,name,store_type,whatsapp,address,gallery,gallery_credits").order("name"),
      db.from("services").select("id,store_id,name,price,duration_minutes,active").order("name"),
      db.from("service_bookings").select("id,customer_name,customer_phone,status,service_slots!inner(starts_at,services!inner(name,store_id))").order("created_at", { ascending: false }),
    ]);
    const error = sh.error || svc.error || appt.error;
    if (error) {
      setMessage(isMissingServiceSchema(error)
        ? { text: "A área de marcações ainda não está disponível. Active a migração de serviços para começar." }
        : { text: rpcError(error), error: true });
      return;
    }
    const list = (sh.data ?? []) as Shop[];
    setShops(list);
    setServices((svc.data ?? []) as Service[]);
    setBookings((appt.data ?? []) as unknown as Booking[]);
    setReady(true);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function action(run: () => Promise<void>, done: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(undefined);
    try { await run(); setMessage({ text: done }); await load(); }
    catch (error) { setMessage({ text: rpcError(error as { message?: string }), error: true }); }
    finally { lock.current = false; setBusy(false); }
  }

  function addService(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!photos.ready) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const pictures = photos.files;
    if (pictures.length > 6) { setMessage({ text: "Seleccione até seis fotografias.", error: true }); return; }
    void action(async () => {
      const images = await Promise.all(pictures.map((image) => uploadMedia(image, "servicos")));
      const id = serviceId || crypto.randomUUID();
      setServiceId(id);
      const { error } = await supabaseBrowser().from("services").upsert({
        id, store_id: shopId, name: String(values.get("name")).trim(), category: String(values.get("category") ?? "outro"), description: String(values.get("description")).trim(),
        price: Number(values.get("price")), duration_minutes: Number(values.get("duration")), images,
      });
      if (error) throw error;
      serviceDraft.clear(); clearServiceId(); await photos.clear();
      form.reset();
    }, "Serviço adicionado.");
  }

  function addSlot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    void action(async () => {
      const starts = new Date(`${values.get("when")}:00+01:00`).toISOString();
      const { error } = await supabaseBrowser().rpc("add_service_slot", { p_service: values.get("service"), p_starts_at: starts });
      if (error) throw error;
      slotDraft.clear();
      form.reset();
    }, "Horário disponível para agendamento.");
  }

  if (!ready) return message ? <p role={message.error ? "alert" : "status"} className={message.error ? "card p-4 text-red-700" : "card p-4"}>{message.text}</p> : <Skeleton className="h-48" />;
  const available = services.filter((item) => item.store_id === shopId);
  const appointments = bookings.filter((booking) => booking.service_slots.services.store_id === shopId);
  const venue = shops.find(shop => shop.id === shopId && shop.store_type === "servicos");
  return (
    <div className="space-y-4">
      <label className="block max-w-md"><span className="label">Loja</span><select disabled={busy} value={shopId} onChange={(e) => setShopId(e.target.value)} className="input">
        {shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
      </select></label>
      {message && <Toast error={message.error} onClose={() => setMessage(undefined)}>{message.text}</Toast>}
      {venue && <VenueEditor key={venue.id} shop={venue} busy={busy} action={action} />}
      {shopId && <div className="grid gap-3 lg:grid-cols-2">
        <form key={`service-${shopId}`} {...serviceDraft.bind} onSubmit={addService} className="card p-4">
          <fieldset disabled={busy} className="space-y-3">
            <h2 className="text-lg font-bold">Adicionar serviço</h2>
            <label className="block"><span className="label">Nome</span><input required name="name" maxLength={100} className="input" /></label>
            <label className="block"><span className="label">Tipo de serviço</span><select name="category" defaultValue="barbearia" className="input">{Object.entries(SERVICE_CATEGORIES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label className="block"><span className="label">Descrição</span><textarea name="description" maxLength={2000} className="input min-h-24" /></label>
            <div className="grid grid-cols-2 gap-2">
              <label><span className="label">Preço em Kz</span><input required name="price" type="number" min="0" max="999999999999" className="input" /></label>
              <label><span className="label">Duração em minutos</span><input required name="duration" type="number" min="5" max="720" className="input" /></label>
            </div>
            <label className="block"><span className="label">Fotos (até 6)</span><input type="file" accept="image/*" multiple className="input" onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (files.length > 6) setMessage({ text: "Seleccione até seis fotografias.", error: true });
              else void photos.replace(files);
            }} /></label>
            {photos.files.length > 0 && <p className="text-sm">{photos.files.map((file) => file.name).join(", ")} <button type="button" className="underline" onClick={() => void photos.clear()}>Remover fotografias</button></p>}
            {photos.error && <p role="alert" className="text-sm text-red-700">{photos.error}</p>}
            <button disabled={!photos.ready} className="btn-primary w-full min-h-11">Guardar serviço</button>
          </fieldset>
        </form>
        <div className="space-y-3">
          <form key={`slot-${shopId}`} {...slotDraft.bind} onSubmit={addSlot} className="card p-4">
            <fieldset disabled={busy || !available.length} className="space-y-3">
              <h2 className="text-lg font-bold">Disponibilizar horário</h2>
              <label className="block"><span className="label">Serviço</span><select required name="service" className="input">{available.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
              <label className="block"><span className="label">Data e hora de Luanda</span><input required name="when" type="datetime-local" className="input" /></label>
              <button className="btn-primary w-full min-h-11">Adicionar horário</button>
            </fieldset>
          </form>
          <section className="card space-y-2 p-4">
            <h2 className="text-lg font-bold">Serviços da loja</h2>
            {!available.length && <p className="text-sm text-ink/65">Ainda sem serviços.</p>}
            {available.map((service) => <div key={service.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 text-sm">
              <p><strong>{service.name}</strong> · {kz(service.price)} · {service.duration_minutes} min</p>
              <button type="button" disabled={busy} className="btn-ghost min-h-10"
                onClick={() => void action(async () => {
                  const { error } = await supabaseBrowser().from("services").update({ active: !service.active }).eq("id", service.id);
                  if (error) throw error;
                }, service.active ? "Serviço ocultado." : "Serviço activado.")}>{service.active ? "Ocultar" : "Activar"}</button>
            </div>)}
          </section>
        </div>
      </div>}
      <section className="card space-y-2 p-4">
        <h2 className="text-lg font-bold">Marcações</h2>
        {!appointments.length && <p className="text-sm text-ink/65">Nenhuma marcação nesta loja.</p>}
        {appointments.map((booking) => {
          const target = bookingWhatsApp(venue?.whatsapp, { id: booking.id, name: booking.customer_name, customerPhone: booking.customer_phone, service: booking.service_slots.services.name, startsAt: booking.service_slots.starts_at });
          return (
          <div key={booking.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3 text-sm">
            <div className="min-w-0">
              <p className="font-semibold">{booking.service_slots.services.name} · {slotDate(booking.service_slots.starts_at)}</p>
              <p>{booking.customer_name} · {booking.customer_phone} · {label[booking.status]}</p>
              <p className="break-all text-xs text-ink/65">Referência: {booking.id}</p>
            </div>
            {venue && (target ? <a href={target} target="_blank" rel="noreferrer" className="btn-ghost min-h-11">Enviar ao WhatsApp do espaço</a> : (
              <div><button type="button" className="btn-ghost min-h-11 opacity-60" disabled>Enviar ao WhatsApp do espaço</button><p className="mt-1 text-xs text-ink/65">Adicione o número com indicativo na página do espaço.</p></div>
            ))}
            {booking.status !== "cancelled" && <div className="flex gap-2">
              {(booking.status === "pending" ? ["confirmed", "cancelled"] : ["cancelled"]).map((status) => <button key={status} type="button" disabled={busy} className="btn-ghost min-h-10"
                onClick={() => void action(async () => {
                  const { error } = await supabaseBrowser().from("service_bookings").update({ status }).eq("id", booking.id).eq("status", booking.status).select("id").single();
                  if (error) throw error;
                }, status === "confirmed" ? "Marcação confirmada." : "Marcação cancelada.")}>{status === "confirmed" ? "Confirmar" : "Cancelar"}</button>)}
            </div>}
          </div>
        ); })}
      </section>
    </div>
  );
}

export default function AdminServices() {
  return <AdminShell roqueOnly><ServicesEditor /></AdminShell>;
}
