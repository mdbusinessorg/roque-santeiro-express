"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import Link from "@/components/ui/native-link";
import { useAuth } from "@/lib/auth";
import { supabaseBrowser } from "@/lib/supabase/client";

export async function adminAssistantRequest(query = "", body?: object) {
  const { data } = await supabaseBrowser().auth.getSession();
  const response = await fetch("/api/admin-assistant" + query, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export function AssistantLink() {
  const { canManageRoque, profile, user } = useAuth();
  const path = usePathname();
  const show = canManageRoque && profile?.id === user?.id && /^\/admin(?:\/|$)/.test(path) && path !== "/admin/assistente";
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!show) return;
    let active = true;
    async function refresh() {
      try {
        const { counts } = await adminAssistantRequest("?count");
        if (active) setCount(Object.values(counts as Record<string, number>).reduce((a, b) => a + b, 0));
      } catch { if (active) setCount(0); }
    }
    void refresh();
    const timer = setInterval(refresh, 60_000);
    return () => { active = false; clearInterval(timer); };
  }, [show, user?.id]);
  if (!show) return null;
  return <Link href="/admin/assistente" aria-label={`Assistente privado${count > 0 ? `, ${count} movimentos novos` : ""}`} className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] right-4 z-30 grid size-12 place-items-center rounded-full bg-neutral-950 text-white shadow-xl md:bottom-6">
    <Bell className="size-5" aria-hidden />
    {count > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-700 px-1.5 py-0.5 text-[10px] font-bold">{count > 99 ? "99+" : count}</span>}
  </Link>;
}
