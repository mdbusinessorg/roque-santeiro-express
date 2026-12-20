"use client";

import Link from "@/components/ui/native-link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { kz } from "@/lib/utils";

export type HeroSlide = { href: string; image: string; alt?: string; tag: string; title: string; subtitle: string; price: number | null; compare: number | null; cta: string; editorial?: boolean; podium?: boolean };

export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  const n = slides.length;
  useEffect(() => {
    if (reduce !== false || paused || n < 2) return;
    const t = setTimeout(() => setI((v) => (v + 1) % n), 5500);
    return () => clearTimeout(t);
  }, [paused, n, reduce, i]);
  if (!n) return null;
  const s = slides[i % n];
  const go = (d: number) => setI((v) => (v + d + n) % n);

  return (
    <div
      className="relative overflow-hidden rounded-[1.6rem] border border-line bg-white shadow-[0_24px_60px_-44px_rgba(24,24,27,0.5)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <span className="pointer-events-none absolute -right-16 top-0 h-72 w-72 rounded-full bg-amber-100/55 blur-3xl" aria-hidden />
      {/* Todas as imagens do hero são pedidas logo ao abrir, para a troca de slide ser imediata. */}
      <div aria-hidden className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {slides.map((slide, k) => <img key={slide.image} src={slide.image} alt="" loading="eager" decoding="async" fetchPriority={k === 0 ? "high" : "auto"} />)}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={i}
          drag={n > 1 ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={reduce ? 0 : 0.18}
          onDragEnd={(_, info) => { if (info.offset.x < -50) go(1); else if (info.offset.x > 50) go(-1); }}
          initial={reduce ? false : { opacity: 0, x: 36 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? undefined : { opacity: 0, x: -36 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className={`relative grid min-h-[236px] touch-pan-y items-center sm:min-h-[330px] lg:min-h-[380px] ${s.editorial ? "grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]" : "grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]"}`}
        >
          <div className="z-10 min-w-0 pb-12 pl-4 pr-1 pt-5 sm:py-12 sm:pl-8">
            <span className="inline-block rounded-full bg-promo/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-wide text-promo sm:text-xs">{s.tag}</span>
            <h2 className={`mt-3 break-words font-black tracking-tight text-ink ${s.editorial ? "text-[clamp(1.3rem,3.5vw,3.1rem)] leading-[1.02]" : "text-[25px] uppercase leading-[0.95] sm:text-4xl xl:text-5xl"}`}>{s.title}</h2>
            <p className="mt-2 line-clamp-2 max-w-xs text-[12.5px] leading-snug text-ink/60 sm:mt-4 sm:text-base">{s.subtitle}</p>
            {s.price !== null && <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <b className="text-base font-extrabold text-ink sm:text-2xl">{kz(s.price)}</b>
              {s.compare && <s className="text-[11px] text-ink/40 sm:text-sm">{kz(s.compare)}</s>}
            </p>}
            <Link href={s.href} draggable={false} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-promo px-4 py-2.5 text-[12.5px] font-bold text-white shadow-lg shadow-promo/30 transition hover:bg-accent-600 active:scale-95 sm:mt-6 sm:gap-2 sm:px-6 sm:py-3 sm:text-sm">
              {s.cta}<ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <Link href={s.href} draggable={false} aria-label={s.subtitle || s.title} className="relative flex h-full min-w-0 items-center justify-center pr-2 sm:pr-4">
            {s.podium && <div aria-hidden className="pointer-events-none absolute inset-x-[7%] bottom-[17%] h-[10%] rounded-[50%] bg-gradient-to-b from-white to-neutral-200 shadow-[0_16px_25px_-12px_rgba(45,39,34,0.5)] before:absolute before:inset-x-0 before:top-0 before:h-[62%] before:rounded-[50%] before:border before:border-white before:bg-[radial-gradient(ellipse_at_top,#fff_40%,#f1eeea_100%)]" />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <motion.img
              src={s.image}
              alt={s.alt ?? s.subtitle}
              draggable={false}
              loading="eager"
              initial={reduce ? false : { y: 14, scale: 0.96 }}
              animate={s.editorial && !s.podium && !reduce ? { y: [0, -7, 0], scale: 1 } : { y: 0, scale: 1 }}
              transition={s.editorial && !s.podium && !reduce ? { y: { duration: 5, repeat: Infinity, ease: "easeInOut" } } : { duration: reduce ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }}
              className={`z-10 object-contain ${s.podium ? "absolute bottom-[22%] left-[4%] h-[55%] w-[92%] object-bottom drop-shadow-[0_9px_7px_rgba(36,28,23,0.24)]" : s.editorial ? "relative max-h-[300px] w-full drop-shadow-[0_16px_12px_rgba(65,29,24,0.23)]" : "relative max-h-[300px] w-full mix-blend-multiply"}`}
            />
          </Link>
        </motion.div>
      </AnimatePresence>
      {n > 1 && (
        <div className="absolute inset-x-4 bottom-3 z-20 flex items-center gap-3 sm:inset-x-8 sm:bottom-4">
          <span className="text-[11px] font-bold tabular-nums tracking-wide text-ink/70" aria-live="polite">
            {String((i % n) + 1).padStart(2, "0")}<span className="text-ink/35"> / {String(n).padStart(2, "0")}</span>
          </span>
          <div className="flex max-w-[180px] flex-1 items-center gap-1.5">
            {slides.map((_, k) => {
              const state = k < i % n ? "done" : k === i % n ? "on" : "todo";
              return (
                <button key={k} type="button" aria-label={`Destaque ${k + 1} de ${n}`} aria-current={state === "on" ? "true" : undefined} onClick={() => setI(k)} className="group flex h-7 flex-1 items-center">
                  <span className="relative h-[3px] w-full overflow-hidden rounded-full bg-neutral-900/12 transition group-hover:bg-neutral-900/25">
                    {state === "done" && <span className="absolute inset-0 bg-neutral-900" />}
                    {state === "on" && (reduce !== false
                      ? <span className="absolute inset-0 bg-neutral-900" />
                      : <span key={`${i}-${paused}`} className="hero-progress absolute inset-0 origin-left bg-neutral-900" style={{ animationPlayState: paused ? "paused" : "running" }} />)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="ml-auto hidden items-center gap-1.5 sm:flex">
            <button type="button" aria-label="Destaque anterior" onClick={() => go(-1)} className="grid size-9 place-items-center rounded-full border border-line bg-white/80 text-ink backdrop-blur transition hover:bg-white active:scale-90"><ChevronLeft className="size-4" /></button>
            <button type="button" aria-label="Destaque seguinte" onClick={() => go(1)} className="grid size-9 place-items-center rounded-full border border-line bg-white/80 text-ink backdrop-blur transition hover:bg-white active:scale-90"><ChevronRight className="size-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}
