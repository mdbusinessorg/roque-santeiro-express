export const DELIVERY_STATES = {
  assigned: "Motoboy atribuído", reassigned: "Motoboy substituído", picked_up: "Encomenda recolhida",
  en_route: "Em rota", delivered: "Entregue", cancelled: "Entrega cancelada",
} as const;
export type DeliveryStatus = Exclude<keyof typeof DELIVERY_STATES, "reassigned">;
export type Delivery = {
  order_id: string; order_code: string; rider_id: string | null; status: DeliveryStatus;
  latitude: number | null; longitude: number | null; accuracy: number | null; located_at: string | null; updated_at: string;
  customer_latitude?: number | null; customer_longitude?: number | null; customer_accuracy?: number | null; customer_located_at?: string | null;
};
export type DeliveryEvent = { id: number; status: keyof typeof DELIVERY_STATES; created_at: string };
export const NEXT_DELIVERY: Partial<Record<DeliveryStatus, DeliveryStatus>> = {
  assigned: "picked_up", picked_up: "en_route", en_route: "delivered",
};
export const deliveryIsOpen = (status: DeliveryStatus) => status !== "delivered" && status !== "cancelled";
export const deliveryTime = (value: string) => new Date(value).toLocaleString("pt-AO", { dateStyle: "short", timeStyle: "short" });
