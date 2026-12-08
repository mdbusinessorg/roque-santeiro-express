"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "@/components/ui/native-link";
import { useDraftState, useFormFields } from "@/lib/form-draft";
import { Skeleton } from "@/components/ui/feedback";
import { useAuth } from "@/lib/auth";
import { rpcError } from "@/lib/rpc-error";
import { slotDate, type ServiceSlot } from "@/lib/services";
import { supabaseBrowser } from "@/lib/supabase/client";

export function ServiceBooking({ serviceId, serviceName }: { serviceId: string; serviceName: string }) {
  const { user, profile, loading } = useAuth();
  const [slots, setSlots] = useState<ServiceSlot[] | null>(null);
  const [slot, select, clearSlot] = useDraftState(`booking.${serviceId}.slot`, "");
  const fields = useFormFields(`booking.${serviceId}.details`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booking, setBooking] = useDraftState<{ id: string; at: string } | null>(`booking.${serviceId}.receipt`, null);
  const lock = useRef(false);

  const load = useCallback(async () => {
    const { data, error } = await supabaseBrowser().rpc("list_available_service_slots", { p_service: serviceId });
    if (error) { setError("Não foi possível carregar os horários."); setSlots([]); }
    else setSlots(data as ServiceSlot[]);
  }, [serviceId]);
  useEffect(() => { void load(); }, [load]);

  async function book(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const chosen = slots?.find((row) => row.id === slot);
    if (!chosen || lock.current || !user) return;
    const form = new FormData(event.currentTarget);
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await supabaseBrowser().rpc("book_service_slot", { p_slot: slot, p_name: form.get("name"), p_phone: form.get("phone") });
      if (error) throw error;
      setBooking({ id: data as string, at: chosen.starts_at });
      fields.clear(); clearSlot();
    } catch (e) {
      setError(rpcError(e as { message?: string }));
      void load();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (booking) {
    const message = encodeURIComponent(`Olá! Pedi o agendamento de ${serviceName} para ${slotDate(booking.at)} (hora de Luanda). Referência: ${booking.id}.`);
    return <section className="card h-fit space-y-3 p-4" role="status">
      <h2 className="text-lg font-bold">Pedido de agendamento registado</h2>
      <p>A marcação de {slotDate(booking.at)} aguarda confirmação da Roque.</p>
      <a href={`https://wa.me/351964057185?text=${message}`} target="_blank" rel="noopener noreferrer" className="btn-primary min-h-11">Continuar pelo WhatsApp</a>
      <button type="button" className="ml-2 text-sm font-semibold underline" onClick={() => { setBooking(null); select(""); void load(); }}>Novo agendamento</button>
    </section>;
  }

  return <form key={user?.id ?? "anonymous"} {...fields.bind} onSubmit={book} className="card h-fit space-y-3 p-4">
    <h2 className="text-lg font-bold">Agendar</h2>
    {loading || !slots ? <Skeleton className="h-24" /> : (
      <>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {!slots.length ? <p>Não há horários livres neste momento.</p> : !user ? <Link href={`/entrar?next=/servicos/${serviceId}`} className="btn-primary min-h-11">Iniciar sessão para agendar</Link> : (
          <>
            <label className="block"><span className="label">Data e hora de Luanda</span>
              <select required value={slots.some((item) => item.id === slot) ? slot : ""} onChange={(e) => select(e.target.value)} className="input">
                <option value="">Escolher horário</option>
                {slots.map((s) => <option key={s.id} value={s.id}>{slotDate(s.starts_at)}</option>)}
              </select>
            </label>
            <label className="block"><span className="label">Nome</span><input required name="name" defaultValue={profile?.full_name ?? ""} maxLength={100} className="input" /></label>
            <label className="block"><span className="label">Telefone</span><input required name="phone" type="tel" defaultValue={profile?.phone ?? ""} minLength={7} maxLength={32} className="input" /></label>
            <button disabled={busy || !slot} className="btn-primary min-h-11 w-full">{busy ? "A agendar…" : "Pedir agendamento"}</button>
          </>
        )}
      </>
    )}
  </form>;
}
