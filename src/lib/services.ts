export const SERVICE_SELECT = "id,store_id,name,description,images,price,duration_minutes,active,category,stores!inner(name,slug)";

export type Service = {
  id: string; store_id: string; name: string; description: string; images: string[]; price: number;
  duration_minutes: number; active: boolean; category: string; stores: { name: string; slug: string };
};
export type ServiceSlot = { id: string; starts_at: string };

export function isMissingServiceSchema(error: { code?: string } | null) {
  return error?.code === "PGRST205" || error?.code === "42P01";
}

export function slotDate(at: string) {
  return new Intl.DateTimeFormat("pt-AO", { timeZone: "Africa/Luanda", dateStyle: "medium", timeStyle: "short" }).format(new Date(at));
}

export const SERVICE_CATEGORIES: Record<string, string> = {
  barbearia: "Barbearia", salao: "Salão de beleza", maquilhagem: "Maquilhagem", unhas: "Unhas", estetica: "Estética",
  massagem: "Massagem", fotografia: "Fotografia", reparacao: "Reparações", outro: "Outros",
};
