export const MUSIC_KEY = "music";
export const DEFAULT_MUSIC = "/audio/loja.mp3";

export function musicUrl(value: unknown): string | undefined {
  const url = (value as { url?: unknown } | null)?.url;
  return typeof url === "string" && url.startsWith("https://") ? url : undefined;
}
