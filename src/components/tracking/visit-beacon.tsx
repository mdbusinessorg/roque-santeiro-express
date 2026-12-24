"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { anonId, getConsent } from "@/lib/tracking";

const SKIP = ["/admin", "/motoboy", "/vendedor", "/entrar", "/api"];

function sourceOf(ref: string): string {
  if (!ref) return "directo";
  try {
    if (new URL(ref).origin === location.origin) return "";
    const h = new URL(ref).hostname.toLowerCase();
    if (/google\./.test(h)) return "google";
    if (/bing\.|duckduckgo\.|yahoo\.|ecosia\./.test(h)) return "pesquisa";
    if (/facebook\.|fb\.com/.test(h)) return "facebook";
    if (/instagram\./.test(h)) return "instagram";
    if (/whatsapp\.|wa\.me/.test(h)) return "whatsapp";
    if (/tiktok\./.test(h)) return "tiktok";
    return "outro";
  } catch { return "outro"; }
}

function entrySource(): string {
  try {
    const stored = sessionStorage.getItem("rse_visit_source");
    if (stored) return stored;
    const params = new URLSearchParams(location.search);
    const utm = (params.get("utm_source") || "").toLowerCase();
    const direct = utm === "google" || utm === "facebook" || utm === "instagram" || utm === "whatsapp" || utm === "tiktok" ? utm : null;
    const source = direct ?? sourceOf(document.referrer) ?? "directo";
    sessionStorage.setItem("rse_visit_source", source || "directo");
    return source || "directo";
  } catch { return "directo"; }
}

export function VisitBeacon() {
  const path = usePathname();
  const last = useRef("");

  useEffect(() => {
    if (!path || SKIP.some((p) => path.startsWith(p)) || last.current === path) return;
    last.current = path;
    const source = entrySource();
    const timer = setTimeout(() => {
      if (getConsent()?.analytics === false) return;
      void supabaseBrowser().rpc("log_page_view", { p_anon: anonId(), p_path: path, p_referrer: document.referrer || null, p_source: source }).then(() => {}, () => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [path]);

  return null;
}
