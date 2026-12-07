"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Store } from "@/lib/types";

const StoreContext = createContext<{ store: Store; reload: () => Promise<void> } | null>(null);

export function RoqueStoreProvider({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [stores, setStores] = useState<Store[] | null>(null);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState(false);
  const reload = useCallback(async () => {
    const { data, error } = await supabaseBrowser().from("stores").select("*").order("name");
    setError(Boolean(error));
    if (error) return;
    const next = (data ?? []) as Store[];
    setStores(next);
    const previous = sessionStorage.getItem("roque-management-store");
    setSelected((id) => [id, previous].find((value) => next.some((shop) => shop.id === value)) ?? next.find((shop) => shop.is_official)?.id ?? next[0]?.id ?? "");
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  if (error) return <p role="alert" className="card p-4 text-sm">Não foi possível carregar as lojas. <button className="font-semibold underline" onClick={reload}>Tentar novamente</button></p>;
  if (!stores) return <div className="skeleton h-60" />;
  const store = stores.find((shop) => shop.id === selected);
  if (!store) return <p className="card p-4 text-sm">Ainda não há lojas para gerir.</p>;
  return (
    <>
      <label className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
        Loja em gestão
        <select className="input max-w-sm" value={selected} disabled={path.startsWith("/vendedor/produtos/")} onChange={(event) => {
          const id = event.target.value;
          setSelected(id);
          sessionStorage.setItem("roque-management-store", id);
        }}>
          {stores.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
        </select>
      </label>
      <StoreContext.Provider key={store.id} value={{ store, reload }}>{children}</StoreContext.Provider>
    </>
  );
}

export function useMyStore() {
  const state = useContext(StoreContext);
  if (!state) throw new Error("Gestão de loja fora do painel Roque.");
  return state;
}
