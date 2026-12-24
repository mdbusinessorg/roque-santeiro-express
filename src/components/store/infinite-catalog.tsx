"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import type { Product } from "@/lib/types";
import { ProductGrid } from "@/components/store/product-card";

export function InfiniteCatalog({ initial, total, query }: { initial: Product[]; total: number; query: Record<string, string | undefined> }) {
  const [products, setProducts] = useState(initial);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [end, setEnd] = useState(initial.length >= total);
  const [failed, setFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => v && params.set(k, v));

  const more = useCallback(async () => {
    if (busy.current || end) return;
    busy.current = true;
    setLoading(true); setFailed(false);
    try {
      const next = page + 1;
      const r = await fetch(`/api/produtos?${params.toString()}&pagina=${next}`, { signal: AbortSignal.timeout(15_000) });
      if (!r.ok) throw new Error();
      const j = await r.json() as { products: Product[]; total: number };
      const seen = new Set(products.map((p) => p.id));
      const fresh = j.products.filter((p) => !seen.has(p.id));
      setProducts((current) => [...current, ...fresh]);
      setPage(next);
      if (!fresh.length || products.length + fresh.length >= j.total) setEnd(true);
    } catch { setFailed(true); }
    finally { busy.current = false; setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, end, products.length]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || end) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) void more();
    }, { rootMargin: "900px 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [more, end]);

  return (
    <>
      <ProductGrid products={products} />
      {!end && <div ref={sentinel} className="flex justify-center py-6" role="status" aria-live="polite">
        {loading && <Loader2 aria-hidden className="size-6 animate-spin text-ink/40" />}
        {failed && !loading && <button type="button" onClick={() => void more()} className="btn-ghost min-h-11 px-5">Não foi possível carregar. Tentar de novo</button>}
      </div>}
      {end && products.length > 20 && <p className="py-6 text-center text-xs text-ink/45">Chegou ao fim · {products.length} produtos</p>}
    </>
  );
}
