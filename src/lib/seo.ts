import type { Metadata } from "next";
import { SITE_URL } from "@/lib/utils";

const siteName = "Roque Santeiro Express";
export const siteDescription = "Compras online em Angola: telemóveis, portáteis, tablets, auriculares, smartwatches, moda e muito mais. Envio grátis em Luanda, entrega em todas as províncias e pagamento por transferência, Multicaixa Express ou na entrega.";
export const siteKeywords = ["compras online Angola", "loja online Angola", "comprar online em Luanda", "telemóveis Angola", "portáteis Angola", "auriculares Bluetooth", "smartwatch Angola", "power bank", "moda Angola", "Roque Santeiro Express"];

export function siteUrl(path: string) {
  return new URL(path, SITE_URL).href;
}

export function pageMetadata(title: string, description: string, path: string, image?: string | null): Metadata {
  const url = siteUrl(path);
  const images = image ? [{ url: siteUrl(image), alt: title }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images, siteName, locale: "pt_AO", type: "website" },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images },
  };
}

export function breadcrumb(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Início", path: "/" }, ...items].map(({ name, path }, i) => ({
      "@type": "ListItem", position: i + 1, name, item: siteUrl(path),
    })),
  };
}
