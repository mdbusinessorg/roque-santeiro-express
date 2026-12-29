"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Cookie } from "lucide-react";
import { getConsent, loadPixel, saveConsent, track } from "@/lib/tracking";

export function Tracker() {
  const path = usePathname();
  const [ask, setAsk] = useState(false);
  const [more, setMore] = useState(false);
  const [mk, setMk] = useState(true);
  const [an, setAn] = useState(true);

  useEffect(() => { if (!getConsent()) setAsk(true); else loadPixel(); }, []);
  useEffect(() => { const t = setTimeout(() => track("PageView", {}, `PageView_${path}_${Date.now()}`), 300); return () => clearTimeout(t); }, [path]);

  async function choose(a: boolean, m: boolean) { setAsk(false); await saveConsent(a, m); track("PageView"); window.dispatchEvent(new Event("site-audio-resume")); }

  return typeof document === "undefined" ? null : createPortal(
    <AnimatePresence>
      {ask && (
        <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: "spring", damping: 26, stiffness: 260 }}
          className="fixed inset-x-3 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[210] mx-auto max-w-lg rounded-2xl border border-line bg-white p-3 shadow-xl md:bottom-5" role="dialog" aria-label="Privacidade e cookies">
          <p className="flex items-center gap-2 text-sm font-bold"><Cookie className="h-4 w-4 text-brand-600" />Privacidade e cookies</p>
          <p className="mt-1 text-[12.5px] leading-snug text-ink/70">Usamos cookies essenciais para o carrinho e a sessão e, com a sua autorização, para estatísticas e marketing.</p>
          {more && (
            <div className="mt-3 space-y-2 text-[13px]">
              <label className="flex items-center justify-between gap-3"><span>Medição e recomendações</span><input type="checkbox" checked={an} onChange={(e) => setAn(e.target.checked)} className="h-4 w-4 accent-[#17365c]" /></label>
              <label className="flex items-center justify-between gap-3"><span>Marketing (Meta Pixel)</span><input type="checkbox" checked={mk} onChange={(e) => setMk(e.target.checked)} className="h-4 w-4 accent-[#17365c]" /></label>
            </div>
          )}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button onClick={() => choose(true, true)} className="btn-primary flex-1 py-2 text-sm">Aceitar</button>
            <button onClick={() => choose(false, false)} className="btn flex-1 border border-slate-900/15 bg-slate-900/10 whitespace-nowrap px-3 py-2 text-sm text-ink">Só essenciais</button>
            {more ? <button onClick={() => choose(an, mk)} className="btn w-full py-1.5 text-sm text-brand-600">Guardar escolha</button>
              : <button onClick={() => setMore(true)} className="px-2 py-2 text-xs font-semibold text-ink/60 underline underline-offset-2">Personalizar</button>}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
