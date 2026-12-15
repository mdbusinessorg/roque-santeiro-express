"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { PAYMENT_STEPS, paymentDestination, type PaymentMethod, type paymentSettings } from "@/lib/payment-details";
import { kz, PAY_METHOD } from "@/lib/utils";

function CopyField({ label, value, display = value }: { label: string; value: string; display?: string }) {
  const [status, setStatus] = useState("");
  return <div className="min-w-0 rounded-xl border border-line bg-white p-2.5">
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink/70">{label}</p>
        <p className="select-all font-bold tabular-nums [overflow-wrap:anywhere]">{display}</p>
      </div>
      <button type="button" aria-label={`Copiar ${label}`} className="btn-ghost min-h-10 shrink-0 px-3 text-xs" onClick={async () => {
        try { await navigator.clipboard.writeText(value); setStatus("Copiado."); }
        catch { setStatus("Seleccione o valor para copiar."); }
      }}><Copy aria-hidden className="size-3.5" />Copiar</button>
    </div>
    {status && <p role="status" className="text-xs text-ink/70">{status}</p>}
  </div>;
}

export function PaymentInstructions({ method, settings, amount, code }: {
  method: string; settings: ReturnType<typeof paymentSettings>; amount: number; code?: string;
}) {
  const destination = paymentDestination(method, settings);
  const cash = method === "cash_on_delivery";
  if (!destination && !cash) return null;
  const steps = PAYMENT_STEPS[method as PaymentMethod].flatMap((step, i) => i === 2 && code
    ? [method === "multicaixa_express" ? "Escreva o código da encomenda no campo de mensagem." :
      "Se houver um campo de descrição ou mensagem, indique o código da encomenda.", step] : [step]);
  return (
    <div className="min-w-0 space-y-3 rounded-2xl border border-line bg-mist/60 p-3 text-sm">
      <h3 className="font-extrabold">{PAY_METHOD[method]}</h3>
      {!code && !cash && <p className="rounded-xl bg-white p-2.5 font-semibold">Crie primeiro a encomenda. Só depois faça o pagamento com o código que será apresentado.</p>}
      <CopyField label="Valor a pagar" value={String(amount)} display={kz(amount)} />
      {destination && <>
        <CopyField label={destination.label} value={destination.value} display={method === "transfer" ? destination.value.match(/.{1,4}/g)?.join(" ") : destination.value} />
        {destination.beneficiary && <CopyField label="Beneficiário" value={destination.beneficiary} />}
        {code && <CopyField key={code} label="Código da encomenda" value={code} />}
      </>}
      <ol className="list-outside list-decimal space-y-1.5 pl-5 text-ink/80">
        {steps.map(step => <li key={step} className="pl-1 marker:font-bold">{step}</li>)}
      </ol>
      {!cash && <p className="text-xs leading-relaxed text-ink/70">Envie o comprovativo na página da encomenda. A equipa verifica o pagamento antes de o marcar como pago.</p>}
    </div>
  );
}
