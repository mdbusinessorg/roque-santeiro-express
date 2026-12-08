"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ProgressRing, Skeleton } from "@/components/ui/feedback";
import { StoreAvatar } from "@/components/store/store-avatar";
import { useMyStore } from "@/components/seller/use-my-store";
import { supabaseBrowser } from "@/lib/supabase/client";
import { kz, STORE_STATUS } from "@/lib/utils";

export function salesGoalKey(id: string) { return `rse.sales-goal.${id}`; }

function StoreCard({ shop, active, goal, onSelect }: { shop: ReturnType<typeof useMyStore>["store"]; active: boolean; goal: number; onSelect: () => void }) {
  const reduced = useReducedMotion();
  const [metrics, setMetrics] = useState<{ revenue: number; to_ship: number } | null>();
  const [savedGoal, setSavedGoal] = useState(0);
  useEffect(() => {
    let alive = true;
    try { setSavedGoal(Number(localStorage.getItem(salesGoalKey(shop.id))) || 0); } catch {}
    supabaseBrowser().rpc("store_analytics", { p_store: shop.id, p_days: 30 }).then(({ data, error }) => {
      if (alive) setMetrics(error ? null : data);
    });
    return () => { alive = false; };
  }, [shop.id, active, goal]);
  const target = active ? goal : savedGoal;
  const progress = metrics && target > 0 ? Math.round(metrics.revenue / target * 100) : null;
  return <motion.button type="button" whileHover={reduced ? undefined : { y: -5 }} onClick={onSelect} aria-pressed={active} className={`glass flex min-w-0 items-center gap-3 rounded-2xl border p-4 text-left ${active ? "border-brand-600" : "border-slate-900/10"}`}>
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2"><StoreAvatar store={shop} size={28} /><p className="min-w-0 truncate text-sm font-semibold">{shop.name}</p></div>
      <p className="mt-1 text-xs text-ink/70">{STORE_STATUS[shop.status] ?? shop.status}</p>
      {metrics === undefined ? <Skeleton className="mt-2 h-8" /> : <>
        <p className="mt-2 text-sm font-bold">{metrics ? kz(metrics.revenue) : "Receita indisponível"}</p>
        <p className="text-xs text-ink/70">{metrics ? `${metrics.to_ship} por enviar · ${target ? `meta ${kz(target)}` : "sem meta"}` : "Não foi possível carregar os indicadores."}</p>
      </>}
    </div>
    <ProgressRing value={progress} label="Progresso da meta" />
  </motion.button>;
}

export function StoreProgress({ goal }: { goal: number }) {
  const { store, stores, selectStore } = useMyStore();
  return <section aria-label="Indicadores por loja">
    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
      <h2 className="text-lg font-bold">Desempenho por loja</h2>
      <p className="text-xs text-ink/70">Receita paga · últimos 30 dias</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {stores.filter((shop) => shop.status === "approved" || shop.id === store.id).map((shop) => <StoreCard key={shop.id} shop={shop} active={shop.id === store.id} goal={shop.id === store.id ? goal : 0} onSelect={() => selectStore(shop.id)} />)}
    </div>
  </section>;
}
