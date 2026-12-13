"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Mic, Search, X } from "lucide-react";
import { ServiceList } from "@/components/store/service-list";
import { SERVICE_CATEGORIES, type Service } from "@/lib/services";
import { cn } from "@/lib/utils";

type Recognition = { lang: string; onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void; onend?: () => void; onerror?: () => void; start: () => void };
const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Pesquisa de serviços por texto ou voz, com filtro por tipo. */
export function ServiceExplorer({ services }: { services: Service[] }) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string>();
  const [listening, setListening] = useState(false);
  const [canVoice, setCanVoice] = useState(false);
  useEffect(() => { setCanVoice("webkitSpeechRecognition" in window || "SpeechRecognition" in window); }, []);

  function voice() {
    const W = window as unknown as Record<string, new () => Recognition>;
    const R = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!R || listening) return;
    const r = new R(); r.lang = "pt-PT";
    window.dispatchEvent(new Event("site-audio-pause"));
    setListening(true);
    r.onresult = (e) => setQ(e.results[0][0].transcript.replace(/[.?!]+$/, ""));
    const done = () => { setListening(false); window.dispatchEvent(new Event("site-audio-resume")); };
    r.onend = done;
    r.onerror = done;
    r.start();
  }

  const used = useMemo(() => Object.keys(SERVICE_CATEGORIES).filter((key) => services.some((s) => s.category === key)), [services]);
  const shown = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    return services.filter((s) => {
      if (category && s.category !== category) return false;
      const text = plain(`${s.name} ${s.description ?? ""} ${SERVICE_CATEGORIES[s.category] ?? ""} ${s.stores?.name ?? ""}`);
      return words.every((word) => text.includes(word));
    });
  }, [services, q, category]);

  return (
    <>
      <form role="search" aria-label="Pesquisar serviços" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }} className="relative mt-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-neutral-500" />
        <input value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" aria-label="Pesquisar serviços" placeholder={listening ? "A ouvir…" : "Procurar barbearia, tranças, unhas…"}
          className="h-12 w-full rounded-full border border-neutral-900/10 bg-white pl-11 pr-24 text-base text-ink outline-none placeholder:text-ink/40 focus:ring-4 focus:ring-neutral-900/10" />
        {q && <button type="button" onClick={() => setQ("")} aria-label="Limpar pesquisa" className={cn("absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-ink/45", canVoice ? "right-12" : "right-1.5")}><X className="size-4" /></button>}
        {canVoice && (
          <button type="button" onClick={voice} aria-label="Pesquisar serviços por voz" aria-pressed={listening} className={cn("absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full transition active:scale-90", listening ? "bg-red-600 text-white" : "bg-neutral-950 text-white")}>
            {listening && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-red-500/40" />}
            {listening ? <Loader2 className="relative size-[18px] animate-spin" /> : <Mic className="relative size-[18px]" />}
          </button>
        )}
      </form>
      {used.length > 1 && (
        <div className="no-scrollbar -mx-3 mt-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0">
          {[undefined, ...used].map((key) => (
            <button key={key ?? "all"} type="button" aria-pressed={category === key} onClick={() => setCategory(key)}
              className={cn("min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition active:scale-95", category === key ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-900/10 bg-white")}>
              {key ? SERVICE_CATEGORIES[key] : "Todos"}
            </button>
          ))}
        </div>
      )}
      <div className="mt-4">
        {shown.length ? <ServiceList services={shown} showStore /> : (
          <div role="status" className="card p-6 text-center">
            <p className="font-semibold">Nenhum serviço encontrado{q ? ` para «${q}»` : ""}.</p>
            <button type="button" onClick={() => { setQ(""); setCategory(undefined); }} className="btn-ghost mt-3 min-h-11">Ver todos os serviços</button>
          </div>
        )}
      </div>
    </>
  );
}
