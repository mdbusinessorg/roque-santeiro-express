import { ArrowUpRight } from "lucide-react";
import Link from "@/components/ui/native-link";
import { shoppingGuides } from "@/lib/shopping-guides";

export function ShoppingGuideLinks() {
  return (
    <nav id="guias-de-compras" aria-label="Guias de compras" className="mt-5 scroll-mt-28 rounded-2xl border border-stone-200 bg-white px-4 py-4 sm:px-5">
      <h2 className="text-lg font-extrabold">Guias de compras</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {shoppingGuides.map((hub) => (
          <li key={hub.slug}>
            <Link href={`/${hub.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 px-3.5 text-sm font-bold hover:border-stone-700">
              {hub.label}<ArrowUpRight aria-hidden className="size-3.5" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
