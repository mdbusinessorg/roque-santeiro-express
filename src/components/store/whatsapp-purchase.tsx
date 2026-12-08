import { MessageCircle } from "lucide-react";
import { cn, kz, SITE_URL } from "@/lib/utils";

type PurchaseItem = { slug: string; name: string; price: number; quantity?: number };

export function WhatsAppPurchase({ items, className, onRequest = false }: { items: PurchaseItem[]; className?: string; onRequest?: boolean }) {
  if (!items.length) return null;
  const details = items.map(({ slug, name, price, quantity = 1 }) => {
    const link = new URL(`/produto/${encodeURIComponent(slug)}`, SITE_URL);
    return `• ${quantity} × ${name} — ${kz(price)} cada\n${link}`;
  });
  const message = [onRequest ? "Olá! Podem confirmar a disponibilidade e o prazo desta encomenda?" : "Olá! Gostaria de comprar:", ...details].join("\n\n");

  return (
    <a href={`https://wa.me/351964057185?text=${encodeURIComponent(message)}`}
      target="_blank" rel="noopener noreferrer"
      className={cn("inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-center text-sm leading-tight text-emerald-800 underline decoration-emerald-800/35 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800", className)}>
      <MessageCircle className="h-4 w-4 shrink-0" aria-hidden />
      {onRequest ? "Consultar pelo WhatsApp" : "Comprar pelo WhatsApp"}
    </a>
  );
}
