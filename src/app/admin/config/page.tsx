"use client";

import { CONTACT_KEY, DEFAULT_WHATSAPP, waDigits } from "@/components/store/wa-link";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";
import { PROVINCES } from "@/lib/utils";
import { AdminShell } from "@/components/admin/admin-shell";
import { paymentSettings } from "@/lib/payment-details";
import { CHRISTMAS_THEME_KEY, christmasThemeEnabled } from "@/lib/christmas-theme";

const RECEIVING_FIELDS = [
  ["multicaixa_express_phone", "Telemóvel MULTICAIXA Express"], ["beneficiary", "Beneficiário MULTICAIXA Express"],
  ["paypay_phone", "Telemóvel PayPay"], ["paypay_beneficiary", "Beneficiário PayPay"],
  ["unitel_money_phone", "Telemóvel UNITEL Money"], ["unitel_money_beneficiary", "Beneficiário UNITEL Money"],
  ["iban", "IBAN"], ["bank_beneficiary", "Titular da conta bancária"],
] as const;

export default function AdminConfig() {
  const [rate, setRate] = useState("5");
  const [ship, setShip] = useState({ rse: "0", seller: "3500", pickup: "0" });
  const [zones, setZones] = useState<Record<string, string>>({});
  const [pay, setPay] = useState(() => paymentSettings(null));
  const [whatsapp, setWhatsapp] = useState(DEFAULT_WHATSAPP);
  const [christmas, setChristmas] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    supabaseBrowser().from("settings").select("key,value").then(({ data }) => {
      if (data) setChristmas(christmasThemeEnabled(data.find((r) => r.key === CHRISTMAS_THEME_KEY)?.value));
      (data ?? []).forEach((r: { key: string; value: Record<string, string | number> }) => {
        if (r.key === "commission") setRate(String(r.value.rate));
        if (r.key === "shipping") setZones(Object.fromEntries(Object.entries((r.value.zones ?? {}) as unknown as Record<string, number>).map(([k, v]) => [k, String(v)])));
        if (r.key === "shipping") setShip({ rse: String(r.value.rse ?? 0), seller: String(r.value.seller ?? 0), pickup: String(r.value.pickup ?? 0) });
        if (r.key === CONTACT_KEY) setWhatsapp(waDigits(r.value) ?? DEFAULT_WHATSAPP);
        if (r.key === "payment") setPay(paymentSettings(r.value));
      });
    });
  }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const settings = paymentSettings(pay);
    if (["multicaixa_express_phone", "paypay_phone", "unitel_money_phone"].some(key => {
      const field = key as "multicaixa_express_phone" | "paypay_phone" | "unitel_money_phone";
      return pay[field].trim() && !settings[field];
    }) || (settings.iban && !/^AO\d{23}$/.test(settings.iban)) || Boolean(settings.iban) !== Boolean(settings.bank_beneficiary)) {
      setMsg("Verifique os números de telemóvel. Para transferência bancária, indique um IBAN angolano e o titular, ou deixe ambos vazios.");
      return;
    }
    setBusy(true); setMsg(null);
    const { error } = await supabaseBrowser().from("settings").upsert([
      { key: "commission", value: { rate: Number(rate) } },
      { key: "shipping", value: { rse: Number(ship.rse), seller: Number(ship.seller), pickup: Number(ship.pickup), zones: Object.fromEntries(PROVINCES.map((p) => [p, Number(zones[p] ?? ship.rse) || 0])) } },
      { key: "payment", value: settings },
      { key: CONTACT_KEY, value: { whatsapp: whatsapp.replace(/\D/g, "") } },
      ...(christmas === null ? [] : [{ key: CHRISTMAS_THEME_KEY, value: { enabled: christmas } }]),
    ]);
    setBusy(false); setMsg(error ? rpcError(error) : "Configuração guardada.");
  }
  return (
    <AdminShell>
      <form onSubmit={save} className="card max-w-2xl space-y-4 p-5">
        <label className="flex items-center gap-3 rounded-2xl border border-stone-200 p-3 text-sm font-semibold">
          <input type="checkbox" className="size-4 accent-red-700" checked={christmas ?? true} disabled={christmas === null} onChange={(e) => setChristmas(e.target.checked)} />
          Tema de Natal
        </label>
        <div><label className="label">Comissão global (%)</label><input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" className="input" /><p className="mt-1 text-xs text-ink/50">Prioridade: comissão da loja → da categoria → global.</p></div>
        <div className="grid grid-cols-3 gap-2">
          <div><label className="label">Envio base</label><input value={ship.rse} onChange={(e) => setShip({ ...ship, rse: e.target.value })} className="input" /></div>
          <div><label className="label">Extra envio rápido</label><input value={ship.seller} onChange={(e) => setShip({ ...ship, seller: e.target.value })} className="input" /></div>
          <div><label className="label">Levantamento</label><input value={ship.pickup} onChange={(e) => setShip({ ...ship, pickup: e.target.value })} className="input" /></div>
        </div>
        <fieldset>
          <legend className="label">Envio por província (Kz, 0 = grátis)</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PROVINCES.map((p) => <label key={p} className="text-xs text-ink/70">{p}<input inputMode="numeric" value={zones[p] ?? ""} onChange={(e) => setZones({ ...zones, [p]: e.target.value })} className="input mt-1" /></label>)}
          </div>
        </fieldset>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 font-bold">Dados para receber pagamentos</legend>
          <p className="mb-1 text-sm text-ink/70 sm:col-span-2">Um método sem número ou sem os dados bancários não aparece no checkout. Confirme os dados antes de guardar.</p>
          {RECEIVING_FIELDS.map(([key, label]) => <label key={key} className="label">{label}
            <input value={pay[key]} onChange={e => setPay({ ...pay, [key]: e.target.value })} autoComplete="off"
              inputMode={key.endsWith("_phone") ? "tel" : "text"} maxLength={key.endsWith("_phone") ? 24 : 100}
              pattern={key.endsWith("_phone") ? "(?:(?:[+]244|00244|244) ?)?9[0-9 ]{8,12}" : key === "iban" ? "[Aa][Oo][0-9 ]{23,30}" : undefined} className="input" />
          </label>)}
        </fieldset>
        <div><label className="label" htmlFor="cfg-whatsapp">Número do WhatsApp para compras</label><input id="cfg-whatsapp" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" autoComplete="off" placeholder="244923000000" className="input" /><p className="mt-1 text-xs text-ink/50">Com indicativo do país, sem + nem espaços (Angola: 244…). Usado em “Comprar pelo WhatsApp”, no envio do comprovativo e nos agendamentos.</p></div>
        {msg && <p className="rounded-xl bg-brand-50 p-3 text-sm">{msg}</p>}
        <button disabled={busy} className="btn-primary h-12 w-full">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Guardar</button>
      </form>
    </AdminShell>
  );
}
