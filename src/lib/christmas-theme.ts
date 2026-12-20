export const CHRISTMAS_THEME_KEY = "tema_natal";

export function christmasThemeEnabled(value: unknown) {
  return !(typeof value === "object" && value !== null && "enabled" in value && value.enabled === false);
}
