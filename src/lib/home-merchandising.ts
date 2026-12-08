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

const PRODUCT_HERO: HomeBanner[] = [
  { id: "roque-product-victus", title: "Joga a sério", subtitle: "HP Victus de 15,6″ com Core i7 e RTX 5050, para jogar e criar.", image: "/hero-victus.webp", alt: "Portátil HP Victus 15,6″ aberto", href: "/produto/roque-portatil-hp-victus-15-6-core-i7-e-geforce-rtx-5050-2c940a0f9101", cta: "Comprar agora" },
  { id: "roque-product-spacebuds", title: "A tua música, sem fios", subtitle: "Oraimo SpaceBuds Air 2 com Bluetooth e estojo de carregamento.", image: "/hero-spacebuds.webp", alt: "Oraimo SpaceBuds Air 2 com estojo preto", href: "/produto/roque-oraimo-spacebuds-air-2-630a65bea60e", cta: "Comprar agora" },
  { id: "roque-product-oukitel", title: "Espaço para o teu dia", subtitle: "Oukitel P1 preto, com 8 GB de RAM e 256 GB para as tuas aplicações e fotos.", image: "/hero-oukitel.webp", alt: "Smartphone Oukitel P1 preto, visto de frente e de trás", href: "/produto/roque-smartphone-oukitel-p1-8-gb-256-gb-preto-bfa6d523871a", cta: "Comprar agora" },
];

export function heroProductSlug(banner: HomeBanner) {
  return PRODUCT_HERO.some(({ id }) => id === banner.id) ? banner.href.match(/^\/produto\/([a-z0-9-]+)$/)?.[1] : undefined;
}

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
    && typeof b.image === "string" && (b.image === DEVICE_HERO.image || PRODUCT_HERO.some(({ image }) => image === b.image) || /^https:\/\//i.test(b.image));
}

export function parseHomeMerchandising(data: unknown): HomeMerchandising {
  const raw = (data ?? {}) as Partial<HomeMerchandising>;
  const hero = Array.isArray(raw.hero) ? raw.hero.filter(validBanner).slice(0, BANNER_LIMITS.hero) : [];
  return {
    hero: hero.length === 1 && hero[0].id === CLASSIC_HERO_ID ? PRODUCT_HERO : hero,
    highlights: Array.isArray(raw.highlights) ? raw.highlights.filter(validBanner).slice(0, BANNER_LIMITS.highlights) : [],
  };
}
