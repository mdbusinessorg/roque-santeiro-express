"use client";

import { useEffect, useState, type ReactNode } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export const CONTACT_KEY = "contact";
export const DEFAULT_WHATSAPP = "244926115429";

export function waDigits(value: unknown): string | undefined {
  const raw = (value as { whatsapp?: unknown } | null)?.whatsapp;
  const digits = typeof raw === "string" ? raw.replace(/\D/g, "") : "";
  return digits.length >= 9 && digits.length <= 15 ? digits : undefined;
}

let cached: Promise<string> | undefined;
const loadNumber = () =>
  (cached ??= Promise.resolve(supabaseBrowser().from("settings").select("value").eq("key", CONTACT_KEY).maybeSingle())
    .then(({ data }) => waDigits(data?.value) ?? DEFAULT_WHATSAPP, () => DEFAULT_WHATSAPP));

/** Ligação para o WhatsApp da loja; o número é o definido em Admin → Configurações. */
export function useWhatsAppNumber() {
  const [number, setNumber] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void loadNumber().then((n) => { if (live) setNumber(n); });
    return () => { live = false; };
  }, []);
  return number;
}

export function WaLink({ text, className, children }: { text: string; className?: string; children: ReactNode }) {
  const number = useWhatsAppNumber() ?? DEFAULT_WHATSAPP;
  return <a href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
}
