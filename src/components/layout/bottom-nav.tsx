"use client";

import Link from "@/components/ui/native-link";
import { usePathname } from "next/navigation";
import { CalendarDays, Home, LayoutGrid, ShoppingCart, Store, User } from "lucide-react";
import { useCart } from "@/lib/cart/cart";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/", label: "Início", icon: Home },
  { href: "/categorias", label: "Categorias", icon: LayoutGrid },
  { href: "/lojas", label: "Lojas", icon: Store },
  { href: "/servicos", label: "Serviços", icon: CalendarDays },
  { href: "/carrinho", label: "Carrinho", icon: ShoppingCart },
  { href: "/conta", label: "Conta", icon: User },
];

export function BottomNav() {
  const path = usePathname();
  const { count } = useCart();
  return (
    <nav className="glass pb-safe fixed inset-x-0 bottom-3 z-40 mx-auto w-fit rounded-full p-1.5 md:hidden">
      <ul className="flex items-center gap-1">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-label={label} title={label} aria-current={active ? "page" : undefined} className={cn("relative flex size-11 flex-col items-center justify-center rounded-full transition active:scale-90 sm:size-12", active ? "bg-neutral-950 text-white shadow-lg shadow-black/25" : "bg-neutral-900/[0.05] text-ink/70")}>
                <Icon className={href === "/servicos" ? "size-[17px]" : "size-[21px]"} strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
                {href === "/servicos" && <span className="text-[9px] font-bold leading-none">{label}</span>}
                {href === "/carrinho" && count > 0 && (
                  <span className="promo-gradient absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ring-white">{count}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
