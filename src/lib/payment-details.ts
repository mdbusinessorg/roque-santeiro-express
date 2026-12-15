export const PAYMENT_METHODS = ["multicaixa_express", "paypay", "unitel_money", "transfer", "cash_on_delivery"] as const;
export type PaymentMethod = typeof PAYMENT_METHODS[number];

export const PAYMENT_DEFAULTS = {
  iban: "AO06000500000626932110115", bank_beneficiary: "MATIAS DOMINGOS",
  multicaixa_express_phone: "", beneficiary: "", paypay_phone: "", paypay_beneficiary: "",
  unitel_money_phone: "", unitel_money_beneficiary: "",
};

export function paymentSettings(value: unknown) {
  const raw = (value ?? {}) as Record<string, unknown>;
  const read = (key: string, fallback = "") => typeof raw[key] === "string" ? (raw[key] as string).trim() : fallback;
  const phone = (key: string) => {
    const result = read(key).replace(/[ ()+-]/g, "").replace(/^(?:00)?244(?=9\d{8}$)/, "");
    return /^9\d{8}$/.test(result) ? result : "";
  };
  const iban = read("iban").replace(/\s/g, "").toUpperCase();
  return {
    iban: Object.hasOwn(raw, "bank_beneficiary") ? iban : iban || PAYMENT_DEFAULTS.iban,
    bank_beneficiary: read("bank_beneficiary", iban && iban !== PAYMENT_DEFAULTS.iban ? "" : PAYMENT_DEFAULTS.bank_beneficiary),
    multicaixa_express_phone: phone("multicaixa_express_phone"), beneficiary: read("beneficiary"),
    paypay_phone: phone("paypay_phone"), paypay_beneficiary: read("paypay_beneficiary"),
    unitel_money_phone: phone("unitel_money_phone"), unitel_money_beneficiary: read("unitel_money_beneficiary"),
  };
}

export const PAYMENT_LOGOS: Partial<Record<PaymentMethod, string>> = {
  multicaixa_express: "/pay/multicaixa.svg", paypay: "/pay/paypay-afri.png",
  unitel_money: "/pay/unitel-money.svg", cash_on_delivery: "/pay/cod.svg",
};

export function paymentDestination(method: string, settings: ReturnType<typeof paymentSettings>) {
  switch (method) {
    case "multicaixa_express": return settings.multicaixa_express_phone ? { label: "Telemóvel Multicaixa Express", value: settings.multicaixa_express_phone, beneficiary: settings.beneficiary } : null;
    case "paypay": return settings.paypay_phone ? { label: "Telemóvel PayPay", value: settings.paypay_phone, beneficiary: settings.paypay_beneficiary } : null;
    case "unitel_money": return settings.unitel_money_phone ? { label: "Telemóvel Unitel Money", value: settings.unitel_money_phone, beneficiary: settings.unitel_money_beneficiary } : null;
    case "transfer": return /^AO\d{23}$/.test(settings.iban) && settings.bank_beneficiary ? { label: "IBAN", value: settings.iban, beneficiary: settings.bank_beneficiary } : null;
    default: return null;
  }
}

export const PAYMENT_STEPS: Record<PaymentMethod, string[]> = {
  multicaixa_express: ["Na app MULTICAIXA Express, abra Transferências → Transferências Express.", "Indique o telemóvel do destinatário, o seu nome e o valor exacto.", "Confirme com o seu PIN na app e guarde o comprovativo."],
  paypay: ["Na app PayPay, escolha transferir para outro utilizador PayPay.", "Indique o telemóvel da conta PayPay, confira o destinatário e introduza o valor exacto.", "Confirme a transferência e guarde o comprovativo."],
  unitel_money: ["Abra a app UNITEL Money ou marque *449# e escolha a opção de transferir.", "Indique o número do destinatário, confira os dados e introduza o valor exacto.", "Confirme com o seu PIN e guarde a confirmação da operação."],
  transfer: ["No seu banco, escolha transferência por IBAN.", "Introduza o IBAN e o valor exacto. Confira o nome do beneficiário.", "Confirme a transferência e guarde o comprovativo."],
  cash_on_delivery: ["Não faça uma transferência antecipada.", "Pague o valor indicado quando receber a encomenda."],
};
