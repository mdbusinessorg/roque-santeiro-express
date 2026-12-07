"use client";

import { useState } from "react";

export const TRANSFER_IBAN = "AO06000500000626932110115";
export const TRANSFER_BENEFICIARY = "MATIAS DOMINGOS";
export const TRANSFER_IBAN_DISPLAY = "AO06 0005 0000 0626 9321 1011 5";

export function BankTransfer({ orderNumber }: { orderNumber?: number }) {
  const [status, setStatus] = useState("");
  const proofUrl = orderNumber
    ? `https://wa.me/351964057185?text=${encodeURIComponent(`Olá! Quero enviar o comprovativo da encomenda RSE${orderNumber}.`)}`
    : null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(TRANSFER_IBAN);
      setStatus("IBAN copiado.");
    } catch {
      setStatus("Não foi possível copiar. Seleccione o IBAN para o copiar manualmente.");
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-ink">
      <p>Titular: <strong>{TRANSFER_BENEFICIARY}</strong></p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p><strong>IBAN:</strong> <span className="select-all tabular-nums">{TRANSFER_IBAN_DISPLAY}</span></p>
        <button type="button" onClick={copy} className="btn-ghost min-h-10">Copiar IBAN</button>
      </div>
      {status && <p role="status" className="text-xs">{status}</p>}
      <p>{orderNumber ? <>Indique <strong>RSE{orderNumber}</strong> no descritivo da transferência e envie o comprovativo no formulário abaixo.</> : "Crie a encomenda antes de transferir. Envie o comprovativo na página da encomenda."}</p>
      {proofUrl && <a href={proofUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">Enviar comprovativo pelo WhatsApp</a>}
      <p className="text-xs">O pagamento só é confirmado após verificação pela nossa equipa.</p>
    </div>
  );
}
