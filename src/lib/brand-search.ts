export const ROQUE_STORE_SLUG = "roque-santeiro-express";
export const BRAND_ALTERNATE_NAMES = [
  "Roque Santeiro", "Roke Santeiro", "Roke Santeiro Express", "Roqe Santeiro",
  "Roqe Santeiro Express", "Roque Santero", "Roque Santero Express",
];

export function isRoqueBrandSearch(query: string | undefined) {
  const words = query?.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
  return Boolean(words && /^(?:roque|roke|roqe) (?:santeiro|santero)(?: express)?$/.test(words));
}
