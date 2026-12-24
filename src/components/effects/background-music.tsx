"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { DEFAULT_MUSIC, MUSIC_KEY, musicUrl } from "@/lib/music";

const STATE = "rs-music";
type Saved = { src?: string; t?: number; muted?: boolean };
function saved(): Saved { try { return JSON.parse(localStorage.getItem(STATE) ?? "{}") as Saved; } catch { return {}; } }
function save(value: Saved) { try { localStorage.setItem(STATE, JSON.stringify({ ...saved(), ...value })); } catch {} }

/** Música de fundo do site: autoplay com volume moderado, em loop.
 *  Pausa durante a pesquisa por voz
 *  ou quando o separador está escondido. O botão mostra o estado real.
 *  Depois de silenciar, a música
 *  só volta a tocar clicando outra vez no botão. */
export function BackgroundMusic() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mutedRef = useRef(false);
  const suppressRef = useRef(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const last = saved();
    mutedRef.current = Boolean(last.muted);
    const a = new Audio(last.src ?? DEFAULT_MUSIC);
    const seek = () => { if (last.t && last.t < a.duration) a.currentTime = last.t; };
    a.addEventListener("loadedmetadata", seek, { once: true });
    const remember = () => { if (a.currentTime > 0) save({ t: a.currentTime }); };
    a.addEventListener("timeupdate", remember);
    window.addEventListener("pagehide", remember);
    void supabaseBrowser().from("settings").select("value").eq("key", MUSIC_KEY).maybeSingle().then(({ data, error }) => {
      if (error || audioRef.current !== a) return;
      const src = musicUrl(data?.value) ?? DEFAULT_MUSIC;
      if (src === (last.src ?? DEFAULT_MUSIC)) return;
      a.removeEventListener("loadedmetadata", seek);
      save({ src, t: 0 });
      a.src = src;
      if (!document.hidden && !mutedRef.current && suppressRef.current === 0) void a.play().catch(() => {});
    });
    a.loop = true;
    a.volume = 0.16;
    a.preload = "auto";
    audioRef.current = a;
    const sync = () => {
      const active = !a.paused && !a.ended;
      document.documentElement.toggleAttribute("data-site-music-playing", active);
      setPlaying(active);
    };
    a.addEventListener("play", sync);
    a.addEventListener("playing", sync);
    a.addEventListener("pause", sync);
    a.addEventListener("ended", sync);

    const play = () => { if (!document.hidden && !mutedRef.current && suppressRef.current === 0) void a.play().catch(() => {}); };
    const pause = () => { suppressRef.current += 1; a.pause(); };
    const resume = () => { suppressRef.current = Math.max(0, suppressRef.current - 1); play(); };
    const onVis = () => (document.hidden ? a.pause() : play());
    const kick = (event: Event) => {
      if (!(event.target instanceof Element && event.target.closest("[data-music-toggle]"))) play();
    };

    window.addEventListener("site-audio-pause", pause);
    window.addEventListener("site-audio-resume", resume);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointerdown", kick);
    window.addEventListener("keydown", kick);
    window.addEventListener("touchstart", kick);
    play();

    return () => {
      window.removeEventListener("pagehide", remember);
      window.removeEventListener("site-audio-pause", pause);
      window.removeEventListener("site-audio-resume", resume);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointerdown", kick);
      window.removeEventListener("keydown", kick);
      window.removeEventListener("touchstart", kick);
      a.pause();
      document.documentElement.removeAttribute("data-site-music-playing");
      audioRef.current = null;
    };
  }, []);

  function toggle() {
    const a = audioRef.current;
    if (!a) return;
    mutedRef.current = !a.paused;
    save({ muted: mutedRef.current });
    if (mutedRef.current) a.pause();
    else if (!document.hidden && suppressRef.current === 0) void a.play().catch(() => {});
  }

  return (
    <button
      type="button"
      data-music-toggle
      onClick={toggle}
      aria-label="Música"
      aria-pressed={playing}
      className="fixed bottom-[calc(144px+env(safe-area-inset-bottom))] right-3 z-40 grid h-11 w-11 place-items-center rounded-full bg-neutral-950 text-white shadow-xl shadow-black/25 ring-1 ring-white/15 transition active:scale-90 md:bottom-6 md:right-24"
    >
      {playing ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5 text-white/60" />}
    </button>
  );
}
