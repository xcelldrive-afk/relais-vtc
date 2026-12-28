"use client";

import { useEffect, useRef, useState } from "react";

export type FilmSource = { /** Image fixe, affichée d'abord et seule si le film ne peut pas jouer. */ poster: string; posterNarrow: string; wide: string; narrow: string };
type Saver = Navigator & { connection?: { saveData?: boolean } };

/**
 * Film plein cadre, sans son. L'image fixe arrive avec la page ; le film la remplace quand il est prêt.
 * Mouvement réduit ou économie de données : l'image seule. Le film se met en pause hors de l'écran et au bouton.
 */
export function Film({ source, className = "", button = "right-3 top-20 sm:right-5" }: { source: FilmSource; className?: string; /** Place du bouton pause. */ button?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null), [ready, setReady] = useState(false), [paused, setPaused] = useState(false);
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches || (navigator as Saver).connection?.saveData) return;
    const start = () => setSrc(matchMedia("(max-width: 767px)").matches ? source.narrow : source.wide);
    // La page d'abord : le film se charge au premier geste, sinon trois secondes après l'affichage complet.
    let timer = 0;
    const gestures = ["pointerdown", "scroll", "keydown"] as const;
    const stop = () => { window.clearTimeout(timer); window.removeEventListener("load", later); for (const g of gestures) window.removeEventListener(g, now); };
    const now = () => { stop(); start(); };
    const later = () => { timer = window.setTimeout(now, 3000); };
    for (const g of gestures) window.addEventListener(g, now, { passive: true });
    if (document.readyState === "complete") later(); else window.addEventListener("load", later, { once: true });
    const preferences = () => { if (reduce.matches) { stop(); setSrc(null); setReady(false); } };
    reduce.addEventListener("change", preferences);
    return () => { stop(); reduce.removeEventListener("change", preferences); };
  }, [source]);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let visible = false;
    const sync = () => { if (visible && !paused && !document.hidden) void v.play().catch(() => {}); else v.pause(); };
    const seen = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; sync(); }, { threshold: .1 });
    seen.observe(v);
    document.addEventListener("visibilitychange", sync);
    return () => { seen.disconnect(); document.removeEventListener("visibilitychange", sync); v.pause(); };
  }, [src, paused]);
  return (
    <>
    <div className={`overflow-hidden ${className}`}>
      <picture>
        <source media="(max-width: 767px)" srcSet={source.posterNarrow} />
        {/* Déjà à la bonne taille, chargée en premier. */}
        <img src={source.poster} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
      </picture>
      {src && <video ref={video} aria-hidden="true" tabIndex={-1} src={src} muted playsInline loop preload="metadata" onPlaying={() => setReady(true)}
        className={`absolute inset-0 size-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`} />}
    </div>
    {/* Hors du calque du film : l'ombre et le texte passent au-dessus de lui, jamais au-dessus du bouton. */}
    {ready && <button type="button" aria-label={paused ? "Reprendre le film" : "Mettre le film en pause"} onClick={() => setPaused((p) => !p)}
        className={`absolute z-10 grid size-11 place-items-center rounded-full bg-black/70 text-white hover:bg-black/85 ${button}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="currentColor">{paused ? <path d="M8 5.500v13l11-6.500z" /> : <path d="M7 5.500h3.500v13H7zm6.500 0H17v13h-3.500z" />}</svg>
      </button>}
    </>
  );
}
