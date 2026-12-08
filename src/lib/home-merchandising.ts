import { SITE_URL } from "@/lib/utils";

export const HOME_MERCHANDISING_KEY = "home_merchandising";
export const BANNER_LIMITS = { hero: 4, highlights: 6 };
export const CLASSIC_HERO_ID = "roque-classic-watch";
export const CLASSIC_HERO_CARD_SLUGS = {
  audio: "roque-auriculares-ldnio-t03-bluetooth-brancos-c1a53e277f66",
  arrival: "mdm2-carvao-redondo-para-shisha",
};

export type HomeBanner = { id: string; title: string; subtitle: string; image: string; alt: string; href: string; cta: string };
export type HomeMerchandising = Record<keyof typeof BANNER_LIMITS, HomeBanner[]>;

export const DEVICE_HERO: HomeBanner = {
  id: "roque-devices",
  image: "/hero-devices.webp",
  alt: "Ilustração de um iPhone e um computador portátil",
  title: "Tecnologia que acompanha o teu dia",
  subtitle: "Descobre smartphones, computadores e muito mais nas lojas da Roque.",
  href: "/pesquisa",
  cta: "Explorar produtos",
};

export function validBannerLink(value: string) {
  if (!value.startsWith("/") || /[\\\r\n]/.test(value)) return false;
  try { return new URL(value, SITE_URL).origin === new URL(SITE_URL).origin && !value.startsWith("//"); }
  catch { return false; }
}

export function validBanner(banner: unknown): banner is HomeBanner {
  if (!banner || typeof banner !== "object") return false;
  const b = banner as Partial<HomeBanner>;
  return typeof b.id === "string" && typeof b.title === "string" && Boolean(b.title.trim())
    && typeof b.subtitle === "string" && typeof b.alt === "string" && Boolean(b.alt.trim())
    && typeof b.cta === "string" && Boolean(b.cta.trim()) && typeof b.href === "string" && validBannerLink(b.href)
    && typeof b.image === "string" && (b.image === DEVICE_HERO.image || /^https:\/\//i.test(b.image));
}

export function parseHomeMerchandising(data: unknown): HomeMerchandising {
  const raw = (data ?? {}) as Partial<HomeMerchandising>;
  return {
    hero: Array.isArray(raw.hero) ? raw.hero.filter(validBanner).slice(0, BANNER_LIMITS.hero) : [],
    highlights: Array.isArray(raw.highlights) ? raw.highlights.filter(validBanner).slice(0, BANNER_LIMITS.highlights) : [],
  };
}
