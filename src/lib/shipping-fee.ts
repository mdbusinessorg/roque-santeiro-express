type Fees = { rse?: number | string; zones?: Record<string, number | string> };

export function consolidatedShippingFee(fees: Fees | null, province: string) {
  return Math.max(0, Number(fees ? fees.zones?.[province] ?? fees.rse ?? 0 : 2500));
}
