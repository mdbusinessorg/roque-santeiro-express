"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} role="status" aria-label="A carregar" />;
}

export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const id = useId();
  return <span className="group/tip relative inline-flex">
    <span aria-describedby={id} className="contents">{children}</span>
    <span id={id} role="tooltip" className="pointer-events-none absolute left-full top-1/2 z-40 ml-2 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-neutral-950 px-2.5 py-1.5 text-xs font-medium text-white shadow-md group-hover/tip:block group-focus-within/tip:block">{text}</span>
  </span>;
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return <dialog ref={ref} aria-labelledby={id} onCancel={(event) => { event.preventDefault(); onClose(); }} className="w-[min(92vw,28rem)] rounded-2xl p-5 backdrop:bg-black/45">
    <header className="mb-3 flex items-start justify-between gap-3">
      <h2 id={id} className="text-lg font-bold">{title}</h2>
      <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-full p-1 hover:bg-mist"><X className="size-5" /></button>
    </header>
    {children}
  </dialog>;
}

export function Toast({ children, onClose, error = false }: { children: ReactNode; onClose: () => void; error?: boolean }) {
  return <div role={error ? "alert" : "status"} className="fixed bottom-24 left-4 z-40 flex max-w-[min(85vw,28rem)] items-center gap-3 rounded-xl bg-neutral-950 px-4 py-3 text-sm text-white shadow-lg md:bottom-6">
    {children}
    <button type="button" aria-label="Fechar notificação" onClick={onClose} className="ml-auto rounded-full p-1 hover:bg-white/15"><X className="size-4" /></button>
  </div>;
}

export function ProgressRing({ value, label }: { value: number | null; label: string }) {
  return <div role="img" aria-label={value === null ? `${label}: não disponível` : `${label}: ${value}%`} className="relative grid size-16 shrink-0 place-items-center">
    <svg viewBox="0 0 64 64" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
      <circle cx="32" cy="32" r="27" fill="none" strokeWidth="5" className="stroke-slate-200" />
      {value !== null && <circle cx="32" cy="32" r="27" pathLength="100" fill="none" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${Math.min(100, Math.max(0, value))} 100`} className="stroke-brand-600" />}
    </svg>
    <span aria-hidden="true" className="text-xs font-bold tabular-nums">{value === null ? "—" : `${value}%`}</span>
  </div>;
}
