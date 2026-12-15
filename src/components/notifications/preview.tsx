"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import Link from "@/components/ui/native-link";

export type PreviewItem = { id: string | number; title: string; body?: string | null; href?: string | null; unread: boolean };

export function NotificationPreview({ label, className, children, load, fullHref, heading = "Notificações" }: {
  label: string; className: string; children: ReactNode; fullHref: string; heading?: string;
  load: () => Promise<{ items: PreviewItem[]; total: number; capped?: boolean; markRead?: () => Promise<void> }>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof load>> | null>(null);
  const [error, setError] = useState(false);

  async function show() {
    ref.current?.showModal();
    setOpen(true); setResult(null); setError(false);
    try {
      const preview = await load();
      setResult(preview);
      await preview.markRead?.();
    } catch { setError(true); }
  }
  return <>
    <button type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} className={className} onClick={() => void show()}>{children}</button>
    <dialog ref={ref} aria-labelledby={headingId} onClose={() => setOpen(false)}
      onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className="fixed inset-x-2 bottom-[calc(5rem+env(safe-area-inset-bottom))] top-auto m-0 max-h-[calc(100dvh-11rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-auto max-w-none rounded-[1.5rem] border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/35 md:bottom-auto md:left-auto md:right-5 md:top-20 md:w-96">
      <div>
        <div className="sticky top-0 flex items-center justify-between gap-2 border-b border-line bg-white px-4 py-2">
          <h2 id={headingId} className="font-extrabold">{heading}</h2>
          <button type="button" autoFocus aria-label="Fechar" onClick={() => ref.current?.close()} className="grid size-11 place-items-center rounded-full hover:bg-mist"><X aria-hidden className="size-5" /></button>
        </div>
        {!result && <p role="status" className="p-4 text-sm text-ink/75">{error ? "Não foi possível carregar. Feche e tente novamente." : "A carregar…"}</p>}
        {result && !result.items.length && <p className="p-4 text-sm text-ink/75">Sem notificações de momento.</p>}
        {!!result?.items.length && <ul className="divide-y divide-line">
          {result.items.slice(0, 5).map(item => {
            const content = <><span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><strong className="block text-sm">{item.title}</strong>{item.body && <span className="mt-0.5 line-clamp-2 block text-xs text-ink/75">{item.body}</span>}</span>{item.unread && <span aria-label="Nova" className="size-2 shrink-0 rounded-full bg-promo" />}{item.href && <ChevronRight aria-hidden className="size-4 shrink-0" />}</>;
            return <li key={item.id}>{item.href
              ? <Link href={item.href} className="flex min-h-12 items-center gap-2 px-4 py-2.5 hover:bg-mist">{content}</Link>
              : <div className="flex min-h-12 items-center gap-2 px-4 py-2.5">{content}</div>}</li>;
          })}
        </ul>}
        {result && result.total > 5 && <Link href={fullHref} className="flex min-h-12 items-center justify-center border-t border-line p-2 text-sm font-bold hover:bg-mist">Ver todas ({result.capped ? "50+" : result.total})</Link>}
      </div>
    </dialog>
  </>;
}
