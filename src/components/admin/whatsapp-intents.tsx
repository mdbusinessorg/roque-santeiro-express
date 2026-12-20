"use client";

import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { kz } from "@/lib/utils";

type Intent = { id: string; created_at: string; subtotal: number; items: { quantity: number; name: string; price: number }[] };

export function WhatsAppIntents() {
  const [rows, setRows] = useState<Intent[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "done">("idle");

  async function load() {
    setStatus("loading");
    const { data, error } = await supabaseBrowser().from("whatsapp_purchase_intents")
      .select("id,created_at,subtotal,items").order("created_at", { ascending: false }).limit(25);
    setRows((data as Intent[]) ?? []);
    setStatus(error ? "error" : "done");
  }

  return (
    <details className="card p-4" onToggle={(event) => { if (event.currentTarget.open && status === "idle") void load(); }}>
      <summary className="cursor-pointer font-bold">Pedidos pelo WhatsApp</summary>
      <p className="mt-2 text-sm text-ink/65">Últimos 25 pedidos pendentes. Não são encomendas nem confirmam envio de mensagem ou pagamento.</p>
      <button type="button" disabled={status === "loading"} onClick={() => void load()} className="btn-ghost mt-2">Actualizar pedidos</button>
      {status === "loading" && <p role="status" className="mt-2 text-sm">A carregar pedidos…</p>}
      {status === "error" && <p role="alert" className="mt-2 text-sm text-red-700">Não foi possível carregar os pedidos.</p>}
      {status === "done" && !rows.length && <p className="mt-2 text-sm">Sem pedidos registados.</p>}
      <ul className="divide-y divide-line">
        {rows.map((row) => <li key={row.id} className="py-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2"><b className="[overflow-wrap:anywhere]">WA-{row.id}</b><span>{new Date(row.created_at).toLocaleString("pt-PT", { timeZone: "Africa/Luanda" })}</span></div>
          <p className="mt-1 text-ink/70">{row.items.map((item) => `${item.quantity} × ${item.name}`).join(" · ")}</p>
          <p className="mt-1 font-semibold">{kz(row.subtotal)} sem entrega</p>
        </li>)}
      </ul>
    </details>
  );
}
