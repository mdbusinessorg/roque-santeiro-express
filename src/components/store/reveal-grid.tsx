import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ProductCard } from "@/components/store/product-card";

/** Grelha de produtos, sempre nítida: sem efeitos de entrada ao fazer scroll. */
export function RevealGrid({ products, className }: { products: Product[]; className?: string }) {
  if (!products.length) return <p className="card p-8 text-center text-sm text-ink/60">Ainda não há produtos aqui.</p>;
  return (
    <div className={cn("grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5", className)}>
      {products.map((p) => <ProductCard key={p.id} p={p} className="h-full" />)}
    </div>
  );
}
