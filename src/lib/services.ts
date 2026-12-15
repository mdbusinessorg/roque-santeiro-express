export const SERVICE_SELECT = "id,store_id,name,description,images,price,duration_minutes,active,category,stores!inner(name,slug,is_demo)";

export type Service = {
  id: string; store_id: string; name: string; description: string; images: string[]; price: number;
  duration_minutes: number; active: boolean; category: string; stores: { name: string; slug: string; is_demo?: boolean };
};
export type ServiceSlot = { id: string; starts_at: string };

export function serviceDescription(description: string | null) {
  const credits: string[] = [];
  const paragraphs = (description ?? "").split(/\r?\n/).map(line => line.trim()).filter(line => {
    if (!/^foto:\s*/i.test(line)) return Boolean(line);
    credits.push(line);
    return false;
  });
  return { paragraphs, credits };
}

export function isMissingServiceSchema(error: { code?: string } | null) {
  return error?.code === "PGRST205" || error?.code === "42P01";
}

export function slotDate(at: string) {
  return new Intl.DateTimeFormat("pt-AO", { timeZone: "Africa/Luanda", dateStyle: "medium", timeStyle: "short" }).format(new Date(at));
}

export function bookingWhatsApp(phone: string | null | undefined, booking: { id: string; name: string; customerPhone: string; service: string; startsAt: string }) {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!/^[1-9]\d{6,14}$/.test(digits)) return null;
  const text = `Olá! Recebeu um pedido de marcação pelo Roque Santeiro Express.\nServiço: ${booking.service}\nData e hora (Luanda): ${slotDate(booking.startsAt)}\nCliente: ${booking.name}\nTelefone: ${booking.customerPhone}\nReferência: ${booking.id}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export const SERVICE_CATEGORIES: Record<string, string> = {
  barbearia: "Barbearia", salao: "Salão de beleza", maquilhagem: "Maquilhagem", unhas: "Unhas", estetica: "Estética",
  massagem: "Massagem", fotografia: "Fotografia", reparacao: "Reparações", outro: "Outros",
};

export const VENUE_DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function venueHours(days = [1, 2, 3, 4, 5, 6], from = "09:00", until = "18:00") {
  return `${VENUE_DAYS.filter((_, i) => days.includes(i + 1)).join(", ")} · ${from.slice(0, 5)}–${until.slice(0, 5)} (Luanda)`;
}
