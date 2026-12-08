"use client";

import { usePathname } from "next/navigation";
import { BarChart3, CalendarDays, ExternalLink, LayoutGrid, LogOut, MessageSquare, Package, Settings, ShoppingBag, Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/feedback";

const SIDE: [string, typeof LayoutGrid, string][][] = [
  [["/vendedor", LayoutGrid, "Resumo"], ["/vendedor/produtos", Package, "Produtos"], ["/vendedor/encomendas", ShoppingBag, "Encomendas"], ["/vendedor/carteira", Wallet, "Carteira"]],
  [["/vendedor/avaliacoes", MessageSquare, "Avaliações"], ["/vendedor#estatisticas", BarChart3, "Estatísticas"]],
];
const TOP: [string, string][] = [["/vendedor", "Dashboard"], ["/vendedor/produtos", "Produtos"], ["/vendedor/encomendas", "Encomendas"], ["/vendedor/mensagens", "Mensagens"], ["/vendedor/carteira", "Carteira"], ["/vendedor/avaliacoes", "Avaliações"], ["/vendedor/loja", "Perfil da loja"]];

export function DashShell({ children, storeSlug, pendingOrders }: { children: React.ReactNode; storeSlug?: string; pendingOrders?: number }) {
  const path = usePathname();
  const { signOut } = useAuth();
  return (
    <div className="-mx-3 px-3 pb-6 pt-3 sm:mx-0 sm:mt-3 sm:px-0">
      <div className="mb-4 flex items-center gap-2 rounded-full border border-slate-900/10 bg-white/80 p-1.5 shadow-lg shadow-black/30 backdrop-blur-xl">
        <nav className="no-scrollbar flex flex-1 gap-1 overflow-x-auto rounded-full bg-black/25 p-1">
          {TOP.map(([h, l]) => (
            <a key={h} href={h} className={cn("shrink-0 rounded-full px-3.5 py-2 text-[13px] font-medium transition", path === h ? "bg-neutral-900 font-semibold text-white shadow-sm" : "text-ink/60 hover:text-ink")}>{l}</a>
          ))}
        </nav>
        <a href="/admin/servicos" className="flex shrink-0 items-center gap-1.5 rounded-full bg-gold/20 px-3 py-2 text-sm font-semibold text-brand-900 lg:hidden"><CalendarDays className="size-4" aria-hidden="true" />Serviços</a>
        {storeSlug && <a href={`/loja/${storeSlug}`} aria-label="Ver loja" className="hidden h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-900/10 text-ink/80 transition hover:bg-slate-900/15 sm:grid"><ExternalLink className="h-4 w-4" /></a>}
      </div>
      <div className="flex gap-4">
        <aside className="hidden w-14 shrink-0 flex-col gap-3 lg:flex">
          <Tooltip text="Serviços e marcações"><a href="/admin/servicos" aria-label="Serviços e marcações" className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl border border-gold/50 bg-gold/20 text-brand-900 hover:bg-gold/35"><CalendarDays className="size-5" aria-hidden="true" /><span className="text-[9px] font-bold">Serviços</span></a></Tooltip>
          {SIDE.map((group, gi) => (
            <div key={gi} className="flex flex-col items-center gap-2 rounded-full border border-slate-900/10 bg-white/80 p-1.5 shadow-lg shadow-black/30 backdrop-blur-xl">
              {group.map(([h, I, l]) => {
                const on = path === h;
                const count = h === "/vendedor/encomendas" ? pendingOrders : undefined;
                const label = count ? `${l}: ${count} por enviar` : l;
                return <Tooltip key={h} text={label}><a href={h} aria-label={label} className={cn("relative grid h-11 w-11 place-items-center rounded-full transition", on ? "bg-neutral-900 text-white" : "text-ink/55 hover:bg-slate-900/10 hover:text-ink")}><I className="h-[18px] w-[18px]" />{Boolean(count) && <span aria-hidden className="absolute -right-1 -top-0.5 rounded-full bg-brand-700 px-1 text-[10px] font-bold text-white">{count}</span>}</a></Tooltip>;
              })}
            </div>
          ))}
          <div className="mt-auto flex flex-col items-center gap-2 rounded-full border border-slate-900/10 bg-white/80 p-1.5 shadow-lg shadow-black/30 backdrop-blur-xl">
            <Tooltip text="Perfil da loja"><a href="/vendedor/loja" aria-label="Perfil da loja" className="grid h-11 w-11 place-items-center rounded-full text-ink/55 hover:bg-slate-900/10 hover:text-ink"><Settings className="h-[18px] w-[18px]" /></a></Tooltip>
            <Tooltip text="Sair"><button type="button" onClick={() => signOut().then(() => { location.href = "/"; })} aria-label="Sair" className="grid h-11 w-11 place-items-center rounded-full text-ink/55 hover:bg-slate-900/10 hover:text-ink"><LogOut className="h-[18px] w-[18px]" /></button></Tooltip>
          </div>
        </aside>
        <div className="min-w-0 flex-1 space-y-4">{children}</div>
      </div>
    </div>
  );
}

export function Panel({ title, subtitle, action, children, className }: { title?: React.ReactNode; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[28px] border border-slate-900/10 bg-white/80 p-4 backdrop-blur-xl sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-start justify-between gap-2">
          <div><p className="text-[15px] font-semibold text-ink">{title}</p>{subtitle && <p className="text-xs text-ink/50">{subtitle}</p>}</div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function CornerLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} aria-label={label} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-900/10 bg-white/5 text-ink/80 transition hover:bg-neutral-900 hover:text-white">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M8 7h9v9" /></svg>
    </a>
  );
}
