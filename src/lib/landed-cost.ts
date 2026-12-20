export const COST_FIELDS = [
  ["supplier_cost", "Custo do fornecedor"], ["logistics", "Logística"], ["taxes", "Impostos e alfândega"],
  ["packaging", "Embalagem"], ["payment_fees", "Taxas de pagamento"], ["operating_costs", "Custos operacionais"],
  ["returns_allowance", "Provisão para devoluções"],
] as const;

export function landedPrice(costs: Partial<Record<typeof COST_FIELDS[number][0], number>>, margin: number) {
  const cents = COST_FIELDS.reduce((total, [key]) => total + Math.round((costs[key] ?? 0) * 100), 0);
  const basisPoints = Math.round(margin * 10_000);
  return { cost: cents / 100, minimum: basisPoints < 0 || basisPoints >= 10_000 ? null : Math.ceil(cents * 10_000 / (10_000 - basisPoints)) / 100 };
}
