"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { Bell } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabaseBrowser } from "@/lib/supabase/client";
import { NotificationPreview } from "@/components/notifications/preview";

export function NotificationBell({ className, variant }: { className?: string; variant?: "tile" | "summary" }) {
  const { user } = useAuth();
  const channel = useId();
  const [n, setN] = useState(0);
  const prev = useRef(0);
  const ring = useAnimationControls();
  const [wave, setWave] = useState(0);
  useEffect(() => {
    if (n > prev.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ring.start({ rotate: [0, 17, -15, 12, -9, 6, -3, 0], transition: { duration: 0.82, ease: "easeOut" } });
      setWave((w) => w + 1);
    }
    prev.current = n;
  }, [n, ring]);
  useEffect(() => {
    if (!user) return;
    const sb = supabaseBrowser();
    const count = () => sb.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null).then(({ count: c }) => setN(c ?? 0));
    count();
    const ch = sb.channel(`notif-${user.id}-${channel}`).on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, count).subscribe();
    window.addEventListener("rse-notif", count);
    return () => { sb.removeChannel(ch); window.removeEventListener("rse-notif", count); };
  }, [user, channel]);
  if (!user) return null;
  async function load() {
    const sb = supabaseBrowser();
    const { data, count, error } = await sb.from("notifications").select("id,title,body,link,read_at", { count: "exact" })
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(5);
    if (error) throw error;
    const rows = data ?? [];
    return {
      items: rows.map(row => ({ id: row.id, title: row.title, body: row.body, href: /^\/(?![\\/])/.test(row.link ?? "") ? row.link : null, unread: !row.read_at })),
      total: count ?? rows.length,
      markRead: async () => {
        const ids = rows.filter(row => !row.read_at).map(row => row.id);
        if (!ids.length) return;
        const { error } = await sb.from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids).is("read_at", null);
        if (!error) window.dispatchEvent(new Event("rse-notif"));
      },
    };
  }
  return (
    <NotificationPreview load={load} fullHref="/conta/notificacoes" label={`Notificações${n ? ` (${n} novas)` : ""}`}
      className={className ?? (variant === "tile" ? "flex flex-col items-center gap-1.5 rounded-2xl py-2 active:bg-mist" : variant === "summary" ? "text-center" : "relative grid h-10 w-10 place-items-center rounded-full text-white hover:bg-slate-900/15")}>
      {variant === "summary" ? <><span className="block text-lg font-extrabold">{n}</span><span className="block text-[11px] text-white/70">Notificações</span></> :
      <span className={variant === "tile" ? "relative grid size-11 place-items-center rounded-full bg-mist" : "grid place-items-center"}>
      <AnimatePresence>{wave > 0 && <motion.span key={wave} initial={{ scale: 0.6, opacity: 0.55 }} animate={{ scale: 1.7, opacity: 0 }} transition={{ duration: 0.9 }} className="pointer-events-none absolute inset-1 rounded-full border-2 border-current" />}</AnimatePresence>
      <motion.span animate={ring} style={{ originY: 0.15 }} className="grid place-items-center"><Bell className="h-5 w-5" /></motion.span>
      <AnimatePresence>{n > 0 && <motion.span key={n} initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1] }} exit={{ scale: 0 }} className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-promo px-1 text-[10px] font-bold text-white ring-2 ring-white/80">{n > 9 ? "9+" : n}</motion.span>}</AnimatePresence>
      </span>}
      {variant === "tile" && <span className="text-[11.5px] font-medium text-ink/75">Notificações</span>}
    </NotificationPreview>
  );
}
