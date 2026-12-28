"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";

export type FilmStep = { title: string; text: string; state: string; icon: IconName; clip: string; poster: string };
type Saver = Navigator & { connection?: { saveData?: boolean } };

/** Un chapitre à la fois, sans bloquer le défilement. Les quatre textes sont lisibles dès le premier rendu. */
export function RideFilm({ steps }: { steps: readonly FilmStep[] }) {
  const stage = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), id = useId();
  const [step, setStep] = useState(0), [moving, setMoving] = useState(false), [paused, setPaused] = useState(false), [readyClip, setReadyClip] = useState<string | null>(null);
  const now = steps[step]!;
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const allow = () => !reduce.matches && !(navigator as Saver).connection?.saveData;
    // Le clip actif ne se charge qu'à l'approche du bloc. Les autres restent des images.
    const near = new IntersectionObserver(([e]) => { if (e?.isIntersecting && allow()) { setMoving(true); near.disconnect(); } }, { rootMargin: "200px" });
    if (allow()) near.observe(el);
    const change = () => {
      if (!allow()) { setMoving(false); setReadyClip(null); near.disconnect(); }
      else near.observe(el);
    };
    reduce.addEventListener("change", change);
    return () => { near.disconnect(); reduce.removeEventListener("change", change); };
  }, []);
  useEffect(() => {
    const el = stage.current, v = video.current;
    if (!moving || !el || !v) return;
    let visible = false;
    const sync = () => { if (visible && !paused && !document.hidden) void v.play().catch(() => {}); else v.pause(); };
    const seen = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; sync(); }, { threshold: .25 });
    seen.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => { seen.disconnect(); document.removeEventListener("visibilitychange", sync); v.pause(); };
  }, [step, moving, paused]);
  return (
    <div className="cinematic-story lg:grid lg:items-start lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-8">
      <figure className="cinematic-story-stage min-w-0">
        <div ref={stage} id={id} className="cinematic-chapter relative isolate aspect-[16/10] min-h-48 overflow-hidden rounded-[1.5rem] bg-deep text-sand sm:aspect-video lg:aspect-[5/4]">
          {/* eslint-disable-next-line @next/next/no-img-element -- image déjà dimensionnée */}
          <img key={now.poster} src={now.poster} alt="" loading="lazy" className="cinematic-chapter-image absolute inset-0 -z-10 size-full object-cover" />
          {moving && <video key={now.clip} ref={video} aria-hidden="true" tabIndex={-1} src={now.clip} muted playsInline preload="metadata" onPlaying={() => setReadyClip(now.clip)}
            className={`absolute inset-0 -z-10 size-full object-cover transition-opacity duration-500 motion-reduce:transition-none ${readyClip === now.clip ? "opacity-100" : "opacity-0"}`} />}
          <div className="cinematic-frame-shade pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
          <div aria-hidden="true" className="absolute inset-x-4 bottom-4 flex min-h-13 items-center gap-3 rounded-xl bg-raised px-3 py-2 text-ink sm:inset-x-5 sm:bottom-5 sm:px-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon name={now.icon} /></span>
            <span className="min-w-0 flex-1 font-medium">{now.state}</span>
            <span className="text-sm tabular-nums text-muted">{step + 1}/{steps.length}</span>
          </div>
          {moving && <button type="button" className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-black/70 text-white" aria-label={paused ? "Reprendre la cinématique" : "Mettre la cinématique en pause"} onClick={() => setPaused(p => !p)}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-5">{paused ? <path d="M8 5.5v13L19 12z" /> : <path d="M7 5.5h3.5v13H7zm6.5 0H17v13h-3.5z" />}</svg>
          </button>}
        </div>
        <figcaption className="mt-2 text-xs text-muted">Parcours illustré, images de synthèse. Sélectionnez une étape pour la découvrir.</figcaption>
      </figure>
      <ol aria-label="Étapes du parcours" className="mt-4 grid gap-2.5 lg:mt-0">
        {steps.map((s, i) => <li key={s.title}>
          <button type="button" aria-controls={id} aria-pressed={i === step} onClick={() => { if (i !== step) { setStep(i); setReadyClip(null); } }} className="cinematic-step grid w-full grid-cols-[2.4rem_minmax(0,1fr)] items-start gap-3 rounded-2xl border border-line bg-raised p-4 text-left sm:p-5">
            <span aria-hidden="true" className="cinematic-step-number grid size-9 place-items-center rounded-full border border-line font-medium tabular-nums text-muted">{String(i + 1).padStart(2, "0")}</span>
            <span className="min-w-0"><span className="block text-base font-semibold leading-snug sm:text-lg">{s.title}</span><span className="mt-1.5 block text-sm leading-relaxed text-muted sm:text-base">{s.text}</span><span className="mt-2 block text-xs font-medium text-brand">{s.state}</span></span>
          </button>
        </li>)}
      </ol>
    </div>
  );
}
