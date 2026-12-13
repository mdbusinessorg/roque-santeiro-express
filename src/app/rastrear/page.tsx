"use client";

import { useState } from "react";
import { CalendarClock, Hash, Loader2, PackageSearch, Search, Store, Truck } from "lucide-react";
import Link from "@/components/ui/native-link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PAY_STATUS, SUB_STATUS } from "@/lib/utils";
import { Timeline, type SubEvent } from "@/components/account/sub-order-card";

type Res = { code: string; created_at: string; payment_status: string; subs: { id: string; store: string; status: string; carrier: string | null; tracking_code: string | null; estimated_delivery: string | null; events: SubEvent[] | null }[] };
const day = (value: string) => new Date(value).toLocaleDateString("pt-AO", { day: "numeric", month: "long", year: "numeric" });

export default function TrackPage() {
  const [num, setNum] = useState("");
  const [phone, setPhone] = useState("");
  const [res, setRes] = useState<Res | null | undefined>();
  const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { data } = await supabaseBrowser().rpc("track_order_reference", { p_reference: num, p_phone: phone });
    setRes((data as Res) ?? null); setBusy(false);
  }
  return (
    <div className="mx-auto max-w-xl pt-5">
      <section className="overflow-hidden rounded-[1.6rem] bg-neutral-950 p-5 text-white shadow-[0_24px_60px_-34px_rgba(24,24,27,0.7)] sm:p-7">
        <span className="grid size-12 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15"><PackageSearch className="size-6" /></span>
        <h1 className="mt-4 text-[26px] font-extrabold leading-tight tracking-tight">Seguir encomenda</h1>
        <p className="mt-1 text-sm text-white/65">Introduza o código da encomenda e o telefone usado na compra.</p>
        <form onSubmit={go} className="mt-5 grid gap-2.5">
          <label className="block"><span className="mb-1 block text-xs font-semibold text-white/70">Código ou número antigo</span>
            <input required autoCapitalize="characters" spellCheck={false} maxLength={24} value={num} onChange={(e) => setNum(e.target.value)} placeholder="Ex.: RS-A7K9MX" className="h-12 w-full rounded-2xl border-0 bg-white px-4 text-base text-ink outline-none ring-2 ring-transparent placeholder:text-ink/35 focus:ring-amber-300" />
          </label>
          <label className="block"><span className="mb-1 block text-xs font-semibold text-white/70">Telefone</span>
            <input required inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9XX XXX XXX" className="h-12 w-full rounded-2xl border-0 bg-white px-4 text-base text-ink outline-none ring-2 ring-transparent placeholder:text-ink/35 focus:ring-amber-300" />
          </label>
          <button disabled={busy} className="mt-1 flex h-12 items-center justify-center gap-2 rounded-full bg-promo text-[15px] font-bold text-white shadow-lg shadow-promo/30 transition active:scale-[0.98] disabled:opacity-70">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}{busy ? "A procurar…" : "Seguir encomenda"}
          </button>
        </form>
      </section>

      {res === undefined && <p className="mt-4 px-1 text-center text-sm text-ink/55">Tem conta? Veja todas as suas encomendas em <Link href="/conta/encomendas" className="font-semibold text-ink underline underline-offset-2">A minha conta</Link>.</p>}
      {res === null && (
        <div role="status" className="card mt-4 p-6 text-center">
          <p className="font-bold">Não encontrámos essa encomenda</p>
          <p className="mt-1 text-sm text-ink/60">Confirme o código ou número antigo e o telefone usados na compra e tente outra vez.</p>
        </div>
      )}
      {res && (
        <div className="mt-4 space-y-3">
          <div className="card flex items-center justify-between gap-3 p-4 sm:p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink/45">Encomenda</p>
              <p className="text-2xl font-extrabold tracking-tight">{res.code}</p>
              <p className="text-xs text-ink/55">Feita a {day(res.created_at)}</p>
            </div>
            <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${res.payment_status === "paid" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>{PAY_STATUS[res.payment_status]}</span>
          </div>
          {(res.subs ?? []).map((s) => (
            <div key={s.id} className="card p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="flex min-w-0 items-center gap-2 font-bold"><Store className="size-4 shrink-0" /><span className="truncate">{s.store}</span></p>
                <span className="shrink-0 rounded-full bg-neutral-950 px-3 py-1 text-xs font-bold text-white">{SUB_STATUS[s.status] ?? s.status}</span>
              </div>
              {(s.carrier || s.tracking_code || s.estimated_delivery) && (
                <ul className="mt-3 grid gap-2 text-[13px] sm:grid-cols-3">
                  {s.carrier && <li className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2"><Truck className="size-4 shrink-0 text-ink/50" /><span className="min-w-0 truncate">{s.carrier}</span></li>}
                  {s.tracking_code && <li className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2"><Hash className="size-4 shrink-0 text-ink/50" /><span className="min-w-0 truncate">{s.tracking_code}</span></li>}
                  {s.estimated_delivery && <li className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2"><CalendarClock className="size-4 shrink-0 text-ink/50" /><span className="min-w-0 truncate">Previsão: {day(s.estimated_delivery)}</span></li>}
                </ul>
              )}
              <Timeline status={s.status} events={s.events ?? []} createdAt={res.created_at} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
