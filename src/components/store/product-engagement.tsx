"use client";

import { useEffect, useState } from "react";
import { Eye, Heart, MousePointerClick } from "lucide-react";
import type { ProductEngagement as Counts } from "@/lib/data/queries";
import { supabaseBrowser } from "@/lib/supabase/client";
import { logProductView } from "@/lib/tracking";

export function ProductEngagement({ productId, initial }: { productId: string; initial: Counts }) {
  const [counts, setCounts] = useState(initial);
  useEffect(() => {
    let active = true;
    async function refresh() {
      const { data } = await supabaseBrowser().rpc("product_engagement", { p_product: productId });
      if (active && data) setCounts(data as Counts);
    }
    const changed = () => void refresh();
    void logProductView(productId).catch(() => {}).then(refresh);
    window.addEventListener("rse-wishlist", changed);
    window.addEventListener("focus", changed);
    const timer = setInterval(() => { if (!document.hidden) changed(); }, 20_000);
    return () => {
      active = false;
      window.removeEventListener("rse-wishlist", changed);
      window.removeEventListener("focus", changed);
      clearInterval(timer);
    };
  }, [productId]);
  return <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink/60">
    <span className="inline-flex items-center gap-1"><Eye className="size-3.5" aria-hidden />{counts.views} {counts.views === 1 ? "visualização" : "visualizações"}</span>
    <span className="inline-flex items-center gap-1"><MousePointerClick className="size-3.5" aria-hidden />{counts.clicks} {counts.clicks === 1 ? "clique" : "cliques"}</span>
    <span className="inline-flex items-center gap-1"><Heart className="size-3.5" aria-hidden />{counts.wishlists} {counts.wishlists === 1 ? "favorito" : "favoritos"}</span>
  </p>;
}
