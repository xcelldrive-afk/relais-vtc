"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon, type IconName } from "./icons";

export type FilmStep = { title: string; text: string; state: string; icon: IconName };
const ROAD = "M70 40C70 130 330 90 330 180S70 250 70 330s260 60 260 150";

/**
 * Le film d'une course : la voiture avance avec le défilement, étape par étape.
 * Tout le texte est dans la page. Sans script ou avec le mouvement réduit, la route est déjà tracée et la liste se lit normalement.
 */
export function RideFilm({ steps }: { steps: readonly FilmStep[] }) {
  const list = useRef<HTMLOListElement>(null), stage = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(steps.length - 1);
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const measure = () => {
      frame = 0;
      const ol = list.current, el = stage.current;
      if (!ol || !el) return;
      if (still.matches) { el.style.setProperty("--p", "1"); setStep(steps.length - 1); return; }
      const box = ol.getBoundingClientRect(), eye = innerHeight * (innerWidth < 1024 ? .72 : .5);
      const p = Math.min(1, Math.max(0, (eye - box.top) / (box.height * (1 - .5 / steps.length))));
      el.style.setProperty("--p", p.toFixed(4));
      setStep(Math.min(steps.length - 1, Math.floor(p * steps.length)));
    };
    const ask = () => { frame ||= requestAnimationFrame(measure); };
    measure();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    still.addEventListener("change", ask);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", ask); removeEventListener("resize", ask); still.removeEventListener("change", ask); };
  }, [steps.length]);
  const now = steps[step]!;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
      <div className="sticky top-0 z-10 self-start bg-surface pt-3 lg:top-8 lg:pt-0">
      <div ref={stage} aria-hidden="true" style={{ "--p": 1 } as CSSProperties} className="film-scene relative h-[38svh] min-h-64 overflow-hidden rounded-3xl bg-deep text-surface lg:h-[calc(100svh-4rem)] lg:max-h-[44rem]">
        <div className="film-jour absolute inset-0" />
        <svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid meet" fill="none" className="absolute inset-0 size-full p-3 pb-20 lg:p-8 lg:pb-32">
          <path d={ROAD} stroke="#1d5a53" strokeWidth="30" strokeLinecap="round" />
          <path d={ROAD} pathLength="1" className="film-trace" stroke="#c0ebd2" strokeWidth="5" strokeLinecap="round" />
          <circle cx="70" cy="40" r="9" fill="#c0ebd2" /><rect x="319" y="469" width="22" height="22" rx="6" fill="#e08a1e" />
          <g className="film-voiture"><circle r="21" fill="#f3efe0" /><path d="M-9 4v-5l2.4-5.4A2 2 0 0 1-4.800-8h9.600a2 2 0 0 1 1.800 1.200L9-1v5M-9-1H9M-6 4v3M6 4v3" stroke="#123e3c" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" /></g>
        </svg>
        <div key={now.state} className="film-etat absolute inset-x-4 bottom-4 flex min-h-14 items-center gap-3 rounded-2xl bg-raised px-4 py-3 text-ink lg:inset-x-8 lg:bottom-8">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon name={now.icon} /></span>
          <span className="font-display text-lg font-medium">{now.state}</span>
          <span className="ml-auto text-sm tabular-nums text-muted">{step + 1} sur {steps.length}</span>
        </div>
      </div>
      </div>
      <ol ref={list} className="grid">
        {steps.map((s, i) => (
          <li key={s.title} data-active={i === step || undefined} className="film-texte grid min-h-[36svh] content-center gap-3 motion-reduce:min-h-0 motion-reduce:py-5 lg:min-h-[58svh]">
            <h3 className="text-[1.75rem] leading-tight sm:text-4xl">{s.title}</h3>
            <p className="max-w-md text-lg leading-relaxed text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
