"use client";

import { useRef, useState } from "react";
import { cn, kz, SITE_URL } from "@/lib/utils";
import { useWhatsAppNumber } from "@/components/store/wa-link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { checkoutLines } from "@/lib/product-variants";

type PurchaseItem = { product_id: string; slug: string; name: string; price: number; quantity?: number; variant_id?: string; variantLabel?: string };

export function WhatsAppPurchase({ items, className, deliveryPlace, shipping }: {
  items: PurchaseItem[]; className?: string; deliveryPlace?: string; shipping?: number;
}) {
  const number = useWhatsAppNumber();
  const [busy, setBusy] = useState(false);
  const [rejected, setRejected] = useState(false);
  const pending = useRef<Promise<string | null> | null>(null);
  const last = useRef<{ basket: string; id: string } | null>(null);
  if (!items.length) return null;
  const subtotal = items.reduce((sum, item) => sum + item.price * (item.quantity ?? 1), 0);
  function href(id?: string | null) {
    const details = items.map(({ slug, name, price, quantity = 1, variantLabel }) => {
      const link = new URL(`/produto/${encodeURIComponent(slug)}`, SITE_URL);
      return `• ${quantity} × ${name}${variantLabel ? ` (${variantLabel})` : ""} — ${kz(price)} cada\n${link}`;
    });
    const message = [
      "Olá, Roque Santeiro Express! Gostaria de comprar:", ...details,
      `Subtotal: ${kz(subtotal)}`,
      `Local de entrega: ${deliveryPlace || "a indicar"}`,
      `Entrega: ${shipping == null ? "a confirmar" : kz(shipping)}`,
      `Total ${shipping == null ? "sem entrega" : "estimado"}: ${kz(subtotal + (shipping ?? 0))}`,
      id && `Referência do pedido WhatsApp: WA-${id}`,
    ].filter(Boolean).join("\n");
    return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
  }

  async function open() {
    if (!number || pending.current) return;
    setRejected(false);
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    const payload = checkoutLines(items.map(item => ({ ...item, quantity: item.quantity ?? 1 })));
    const basket = JSON.stringify(payload);
    const abort = new AbortController();
    const timeout = window.setTimeout(() => abort.abort(), 2200);
    pending.current = last.current?.basket === basket ? Promise.resolve(last.current.id)
      : Promise.resolve(supabaseBrowser().rpc("register_whatsapp_purchase", { p_items: payload }).abortSignal(abort.signal))
        .then(({ data, error }) => !error && typeof data === "string" ? data : null, () => null);
    setBusy(true);
    try {
      const id = await pending.current;
      if (!id && items.some(item => item.variant_id)) { tab?.close(); setRejected(true); return; }
      if (id) last.current = { basket, id };
      if (tab && !tab.closed) tab.location.replace(href(id));
      else if (!tab) window.location.assign(href(id));
    } finally {
      window.clearTimeout(timeout);
      pending.current = null;
      setBusy(false);
    }
  }

  return (<>
    <button type="button" onClick={() => void open()} disabled={busy || !number}
      className={cn("inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-emerald-50 px-4 py-2 text-center text-sm font-bold text-emerald-900 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60", className)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5 shrink-0">
        <path d="M17.5 14.4c-.3-.2-1.8-.9-2-1-.3-.1-.5-.2-.7.1l-.9 1.1c-.2.2-.3.2-.6.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2c-.2-.3 0-.4.1-.6l.5-.5.3-.5c.1-.2 0-.4 0-.5L9.2 7c-.2-.5-.4-.5-.6-.5h-.5c-.2 0-.6.1-.8.4-.3.3-1 1-1 2.4s1 2.7 1.2 2.9c.1.2 2 3.1 4.9 4.4.7.3 1.2.5 1.6.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3ZM12 2a10 10 0 0 0-8.7 15l-1.4 5 5.2-1.4A10 10 0 1 0 12 2Zm0 18.3a8.3 8.3 0 0 1-4.2-1.2l-.3-.2-3 .8.8-3-.2-.3a8.3 8.3 0 1 1 6.9 3.9Z" />
      </svg>
      {busy ? "A abrir o WhatsApp…" : "Comprar pelo WhatsApp"}
    </button>
    {rejected && <p role="alert" className="text-sm text-red-700">Não foi possível confirmar as opções. Reveja o produto e tente novamente.</p>}</>
  );
}
