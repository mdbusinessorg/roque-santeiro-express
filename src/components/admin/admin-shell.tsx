"use client";

import Link from "@/components/ui/native-link";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, isStaff } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/feedback";
import { AssistantLink } from "@/components/admin/assistant-link";

const tabs = [["/admin", "Lojas"], ["/vendedor", "Gestão por loja"], ["/admin/servicos", "Serviços e marcações"], ["/admin/destaques", "Destaques"], ["/admin/produtos", "Promoções e destaque"], ["/admin/pagamentos", "Pagamentos e encomendas"], ["/admin/financas", "Central financeira"], ["/admin/partners", "Roque Partners"], ["/admin/consignacao", "AMARROS"], ["/admin/avaliacoes", "Avaliações"], ["/admin/tracking", "Tracking"], ["/admin/config", "Configuração"]];
tabs.push(["/admin/fornecedores", "Fornecedores e preços"], ["/admin/roque-track", "Roque Track"]);
const roqueTabs = new Set(["/vendedor", "/admin/destaques", "/admin/produtos", "/admin/servicos", "/admin/fornecedores", "/admin/roque-track"]);
const teamRoute = "/admin/equipa";

export function AdminShell({ children, roqueOnly = false, superAdminOnly = false }: { children: React.ReactNode; roqueOnly?: boolean; superAdminOnly?: boolean }) {
  const { user, profile, loading, canManageRoque } = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { if (!loading && !user) router.replace(`/entrar?next=${path}`); }, [loading, user, router, path]);
  if (loading || !user) return <Skeleton className="mt-6 h-60" />;
  const isSuperAdmin = profile?.role === "super_admin";
  if (!isStaff(profile?.role) || (roqueOnly && !canManageRoque) || (superAdminOnly && !isSuperAdmin)) return <div className="card mx-auto mt-8 max-w-md p-8 text-center text-sm">Sem permissão. Esta área é só para a equipa do Roque Santeiro Express.</div>;
  return (
    <div className="pt-5">
      <h1 className="mb-3 px-1 text-2xl font-extrabold tracking-tight">Administração</h1>
      <div className="no-scrollbar -mx-3 mb-4 flex gap-2 overflow-x-auto px-3">
        {[...(canManageRoque ? [["/admin/assistente", "Assistente privado"]] : []), ...tabs, ...(isSuperAdmin ? [[teamRoute, "Equipa / Admins"]] : [])].filter(([h]) => !roqueTabs.has(h) || canManageRoque).map(([h, l]) => <Link key={h} href={h} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", (path === h || (h === "/vendedor" && path.startsWith("/vendedor/"))) ? "brand-gradient text-white" : "glass text-brand-900")}>{l}</Link>)}
      </div>
      {children}
      <AssistantLink />
    </div>
  );
}
