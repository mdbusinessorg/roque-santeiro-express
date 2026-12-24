"use client";

import Link from "@/components/ui/native-link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  Bike, Boxes, ClipboardList, Handshake, HeartHandshake, LayoutDashboard, Menu,
  MessageSquareWarning, Package, Settings, Sparkles, Star, Store, Tags, Truck, Users, Wallet, X,
} from "lucide-react";
import { useAuth, isStaff } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/feedback";
import { AssistantLink } from "@/components/admin/assistant-link";

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard; roque?: boolean; superOnly?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const GROUPS: NavGroup[] = [
  { label: "Visão geral", items: [
    { href: "/admin", label: "Painel", icon: LayoutDashboard },
  ] },
  { label: "Vendas", items: [
    { href: "/admin/pagamentos", label: "Pagamentos e encomendas", icon: ClipboardList },
    { href: "/admin/roque-track", label: "Roque Track", icon: Bike, roque: true },
    { href: "/admin/financas", label: "Central financeira", icon: Wallet },
  ] },
  { label: "Catálogo", items: [
    { href: "/vendedor/produtos", label: "Produtos", icon: Package, roque: true },
    { href: "/admin/produtos", label: "Promoções e destaque", icon: Tags, roque: true },
    { href: "/admin/destaques", label: "Destaques da home", icon: Sparkles, roque: true },
    { href: "/admin/fornecedores", label: "Fornecedores e preços", icon: Boxes, roque: true },
  ] },
  { label: "Lojas e serviços", items: [
    { href: "/admin/lojas", label: "Lojas", icon: Store },
    { href: "/vendedor", label: "Gestão por loja", icon: Store, roque: true },
    { href: "/admin/servicos", label: "Serviços e marcações", icon: HeartHandshake },
    { href: "/admin/partners", label: "Roque Partners", icon: Handshake },
    { href: "/admin/consignacao", label: "AMARROS", icon: Users },
    { href: "/admin/avaliacoes", label: "Avaliações", icon: Star },
  ] },
  { label: "Sistema", items: [
    { href: "/admin/assistente", label: "Assistente privado", icon: MessageSquareWarning, roque: true },
    { href: "/admin/tracking", label: "Tracking", icon: Truck },
    { href: "/admin/config", label: "Configuração", icon: Settings },
    { href: "/admin/equipa", label: "Equipa / Admins", icon: Users, superOnly: true },
  ] },
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 19 ? "Boa tarde" : "Boa noite";
}

function NavItems({ path, canManageRoque, isSuperAdmin, onNavigate }: { path: string; canManageRoque: boolean; isSuperAdmin: boolean; onNavigate?: () => void }) {
  const reduce = useReducedMotion();
  return (
    <nav aria-label="Administração" className="space-y-5">
      {GROUPS.map((group) => {
        const items = group.items.filter((i) => (!i.roque || canManageRoque) && (!i.superOnly || isSuperAdmin));
        if (!items.length) return null;
        return (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-stone-400">{group.label}</p>
            <ul className="space-y-0.5">
              {items.map(({ href, label, icon: Icon }) => {
                const active = path === href || (href !== "/admin" && path.startsWith(href));
                return (
                  <li key={href}>
                    <Link href={href} onClick={onNavigate}
                      className={cn("relative flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-semibold transition-colors",
                        active ? "text-neutral-950" : "text-stone-500 hover:bg-stone-100 hover:text-neutral-900")}>
                      {active && (
                        <motion.span layoutId={reduce ? undefined : "admin-nav-pill"} transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-white shadow-sm ring-1 ring-stone-200" />
                      )}
                      <Icon aria-hidden className="relative z-10 size-[18px] shrink-0" />
                      <span className="relative z-10 min-w-0 truncate">{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children, roqueOnly = false, superAdminOnly = false }: { children: React.ReactNode; roqueOnly?: boolean; superAdminOnly?: boolean }) {
  const { user, profile, loading, canManageRoque } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => { if (!loading && !user) router.replace(`/entrar?next=${path}`); }, [loading, user, router, path]);
  useEffect(() => { setMenu(false); }, [path]);
  if (loading || !user) return <Skeleton className="mt-6 h-60" />;
  const isSuperAdmin = profile?.role === "super_admin";
  if (!isStaff(profile?.role) || (roqueOnly && !canManageRoque) || (superAdminOnly && !isSuperAdmin)) return <div className="card mx-auto mt-8 max-w-md p-8 text-center text-sm">Sem permissão. Esta área é só para a equipa do Roque Santeiro Express.</div>;

  const name = profile?.full_name?.split(" ")[0] ?? "Admin";
  const date = new Date().toLocaleDateString("pt-AO", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="-mx-3 -mt-4 lg:flex lg:min-h-screen">
      {/* Sidebar — desktop */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 overflow-y-auto border-r border-stone-200 bg-[#fafaf8] px-3 py-4 lg:block">
        <Link href="/admin" className="mb-5 flex items-center gap-2.5 px-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="size-8 rounded-lg object-cover" />
          <span className="min-w-0"><span className="block truncate text-sm font-extrabold tracking-tight">Roque Santeiro</span><span className="block text-[10.5px] font-semibold uppercase tracking-wider text-stone-400">Administração</span></span>
        </Link>
        <NavItems path={path} canManageRoque={canManageRoque} isSuperAdmin={isSuperAdmin} />
      </aside>

      {/* Drawer — mobile */}
      <AnimatePresence>
        {menu && (
          <>
            <motion.button aria-label="Fechar menu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setMenu(false)} className="fixed inset-0 z-40 bg-black/40 lg:hidden" />
            <motion.aside initial={reduce ? { opacity: 0 } : { x: "-100%" }} animate={reduce ? { opacity: 1 } : { x: 0 }} exit={reduce ? { opacity: 0 } : { x: "-100%" }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-72 overflow-y-auto bg-[#fafaf8] px-3 py-4 shadow-2xl lg:hidden">
              <div className="mb-4 flex items-center justify-between px-2">
                <span className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logo.png" alt="" className="size-8 rounded-lg object-cover" />
                  <span className="text-sm font-extrabold">Administração</span>
                </span>
                <button aria-label="Fechar" onClick={() => setMenu(false)} className="grid size-9 place-items-center rounded-full hover:bg-stone-100"><X className="size-5" /></button>
              </div>
              <NavItems path={path} canManageRoque={canManageRoque} isSuperAdmin={isSuperAdmin} onNavigate={() => setMenu(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="min-w-0 flex-1 px-3 pb-10 pt-3 lg:px-8 lg:pt-5">
        <header className="mb-4 flex items-center gap-3">
          <button aria-label="Abrir menu" onClick={() => setMenu(true)} className="grid size-10 shrink-0 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-stone-200 lg:hidden"><Menu className="size-5" /></button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold tracking-tight sm:text-xl">{greeting()}, {name}</h1>
            <p className="truncate text-xs capitalize text-stone-500">{date}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/" className="hidden rounded-full px-3 py-2 text-xs font-semibold text-stone-500 hover:bg-stone-100 sm:block">Ver loja</Link>
            {canManageRoque && <Link href="/admin/assistente" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 text-xs font-bold text-white">Assistente</Link>}
          </div>
        </header>
        <motion.div key={path} initial={reduce ? false : { opacity: 0, y: 14, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          {children}
        </motion.div>
        <AssistantLink />
      </div>
    </div>
  );
}
