import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function kz(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat("pt-AO", { maximumFractionDigits: 0 }).format(n) + " Kz";
}

export function discountPct(price: number, compare?: number | null) {
  if (!compare || compare <= price) return 0;
  return Math.round(((compare - price) / compare) * 100);
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://roquesanteiroexpress.com";

export const PROVINCES = [
  "Luanda", "Bengo", "Benguela", "Bié", "Cabinda", "Cuando", "Cubango", "Cuanza Norte", "Cuanza Sul", "Cunene",
  "Huambo", "Huíla", "Icolo e Bengo", "Lunda Norte", "Lunda Sul", "Malanje", "Moxico", "Moxico Leste", "Namibe", "Uíge", "Zaire",
];

export const SUB_STATUS: Record<string, string> = {
  new: "Encomenda recebida", confirmed: "Confirmada pela loja", preparing: "Em preparação", packed: "Embalada", ready: "Pronta para entrega",
  left_store: "Saiu do armazém/loja", handed_over: "Entregue ao transportador", shipped: "Expedida", in_transit: "Em trânsito", at_hub: "No centro de distribuição",
  out_for_delivery: "Em distribuição", delivered: "Entregue", exception: "Tentativa de entrega falhada", cancelled: "Cancelada", returned: "Devolvida",
  payment_processing: "Pagamento em verificação", payment_confirmed: "Pagamento confirmado", payment_failed: "Pagamento não confirmado", refunded: "Reembolsada",
};
export const PAY_STATUS: Record<string, string> = {
  pending: "Pendente", awaiting_confirmation: "A aguardar confirmação", paid: "Pago",
  failed: "Falhado", refunded: "Reembolsado", partially_refunded: "Parcialmente reembolsado",
};
export const PAY_METHOD: Record<string, string> = {
  multicaixa_express: "Multicaixa Express", paypay: "PayPay", unitel_money: "Unitel Money",
  transfer: "Transferência bancária", cash_on_delivery: "Pagamento na entrega", manual: "Pagamento manual",
};
export const PAYMENT_REFERENCE = "926115429";
export const PAYMENT_INFO: Record<string, { logo: string; alt: string; steps: string[] }> = {
  multicaixa_express: {
    logo: "/pay/multicaixa.svg", alt: "Multicaixa Express",
    steps: ["Abra a app Multicaixa Express e inicie sessão.", "Escolha «Pagar» e indique o valor total da encomenda.", "Introduza a referência 926115429 como descrição do pagamento.", "Confirme o pagamento e guarde o comprovativo."],
  },
  paypay: {
    logo: "/pay/paypay-afri.png", alt: "PayPay",
    steps: ["Abra a app PayPay e inicie sessão.", "Escolha «Enviar» ou «Pagar» e indique o valor total.", "Use a entidade 01055 e a referência 926115429.", "Confirme e guarde o comprovativo."],
  },
  unitel_money: {
    logo: "/pay/unitel-money.svg", alt: "Unitel Money",
    steps: ["Abra a app Unitel Money.", "Escolha «Transferir» para a entidade 00930.", "Indique o valor total da encomenda e a referência 926115429.", "Confirme e guarde o comprovativo."],
  },
  cash_on_delivery: {
    logo: "/pay/cod.svg", alt: "Pagamento na entrega",
    steps: ["Prepare o valor total da encomenda em dinheiro ou multicaixa.", "Pague ao estafeta no momento em que receber a encomenda.", "A encomenda é confirmada pela nossa equipa após a entrega."],
  },
};
export const DELIVERY: Record<string, string> = {
  rse: "Envio normal", seller: "Envio rápido", pickup: "Levantamento na loja",
};
export const DELIVERY_HINT: Record<string, string> = {
  rse: "Preço pela distância até à sua província", seller: "Prioridade na expedição", pickup: "Sem custo de envio",
};
export const STORE_STATUS: Record<string, string> = {
  pending: "Pendente de aprovação", info_requested: "Informação adicional pedida", approved: "Aprovada",
  rejected: "Rejeitada", suspended: "Suspensa",
};
