type Fees = { flat?: number | string; pickup_enabled?: boolean; rse?: number | string; zones?: Record<string, number | string> };

/** Frete único para toda a encomenda (qualquer número de lojas). */
export function flatShippingFee(fees: Fees | null) {
  return Math.max(0, Number(fees?.flat ?? 3800));
}

export function pickupEnabled(fees: Fees | null) {
  return fees?.pickup_enabled !== false;
}

/** Mantido para compatibilidade com encomendas antigas. */
export function consolidatedShippingFee(fees: Fees | null, province: string) {
  return Math.max(0, Number(fees ? fees.zones?.[province] ?? fees.flat ?? fees.rse ?? 0 : 2500));
}
