import { Check, Clock3, ShieldCheck } from "lucide-react";

const steps = [{ label: "Encomenda", icon: Check }, { label: "Pagamento", icon: Clock3 }, { label: "Confirmação", icon: ShieldCheck }];

export function OrderRegistered({ awaitingPayment }: { awaitingPayment: boolean }) {
  return (
    <section aria-labelledby="registered-heading" className="relative overflow-hidden rounded-[1.4rem] bg-neutral-950 p-5 text-white sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,#fbbf2430,transparent_65%)]" />
      <div className="relative">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-amber-200">
          {awaitingPayment ? <Clock3 aria-hidden="true" className="size-4 motion-safe:animate-pulse" /> : <Check aria-hidden="true" className="size-4" />}
          {awaitingPayment ? "A aguardar pagamento" : "Pagamento na entrega"}
        </span>
        <h2 id="registered-heading" className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">Encomenda registada</h2>
        <p className="mt-1 max-w-lg text-sm leading-relaxed text-white/75">{awaitingPayment ? "A compra só fica confirmada depois de validarmos o pagamento. Siga as instruções abaixo." : "Pague no momento da entrega. O vendedor vai preparar a encomenda."}</p>
        {awaitingPayment && (
          <ol aria-label="Etapas do pagamento" className="mt-5 grid grid-cols-3 gap-1 border-t border-white/15 pt-4 sm:gap-3">
            {steps.map(({ label, icon: Icon }, index) => (
              <li key={label} aria-current={index === 1 ? "step" : undefined} className={`relative flex min-w-0 flex-col items-start gap-2 text-xs font-semibold sm:flex-row sm:items-center ${index === 1 ? "text-amber-200" : "text-white/75"}`}>
                <span className={`relative grid size-8 shrink-0 place-items-center rounded-full ${index === 1 ? "bg-amber-300 text-neutral-950" : "bg-white/10"}`}>
                  {index === 1 && <span aria-hidden="true" className="absolute inset-0 rounded-full border border-amber-200 motion-safe:animate-ping" />}
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <span>{label}{index === 0 && <span className="sr-only"> concluída</span>}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
