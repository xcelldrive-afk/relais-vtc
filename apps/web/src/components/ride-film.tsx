"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";

export type FilmStep = { title: string; text: string; state: string; icon: IconName; clip: string; poster: string };
type Saver = Navigator & { connection?: { saveData?: boolean } };

/**
 * Le film d'une course : un plan par étape, qui démarre quand son texte arrive à l'écran.
 * Tout le texte est dans la page. Sans script, avec le mouvement réduit ou l'économie de données, les plans restent des images.
 */
export function RideFilm({ steps }: { steps: readonly FilmStep[] }) {
  const list = useRef<HTMLOListElement>(null), stage = useRef<HTMLDivElement>(null), clips = useRef<(HTMLVideoElement | null)[]>([]);
  const [step, setStep] = useState(0), [moving, setMoving] = useState(false);
  useEffect(() => {
    const ol = list.current, el = stage.current;
    if (!ol || !el) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches || !!(navigator as Saver).connection?.saveData;
    // Les plans ne se chargent qu'à l'approche de la section.
    const near = new IntersectionObserver(([e]) => { if (e?.isIntersecting && !still) { setMoving(true); near.disconnect(); } }, { rootMargin: "600px" });
    near.observe(el);
    let frame = 0;
    const measure = () => {
      frame = 0;
      const eye = innerHeight * (innerWidth < 1024 ? .72 : .5);
      const tops = [...ol.children].map((li) => li.getBoundingClientRect().top);
      setStep(Math.max(0, tops.filter((t) => t < eye).length - 1));
    };
    const ask = () => { frame ||= requestAnimationFrame(measure); };
    measure();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    return () => { near.disconnect(); cancelAnimationFrame(frame); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
  }, []);
  useEffect(() => {
    const el = stage.current;
    if (!moving || !el) return;
    // Un seul plan joue à la fois, depuis son début, puis reste sur sa dernière image.
    const play = (on: boolean) => clips.current.forEach((v, i) => { if (!v) return; if (on && i === step) { v.currentTime = 0; void v.play().catch(() => {}); } else v.pause(); });
    const seen = new IntersectionObserver(([e]) => play(!!e?.isIntersecting), { threshold: .25 });
    seen.observe(el);
    return () => seen.disconnect();
  }, [step, moving]);
  const now = steps[step]!;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-14">
      <div className="sticky top-0 z-10 self-start bg-(--film-fond,var(--surface)) pt-3 max-lg:pt-16 lg:top-[calc(50svh-min(17rem,50svh-2rem))] lg:pt-0">
        <div ref={stage} aria-hidden="true" className="relative h-[40svh] min-h-64 overflow-hidden rounded-3xl bg-deep text-surface lg:h-[min(34rem,calc(100svh-4rem))]">
          {steps.map((s, i) => (
            <div key={s.title} className={`film-plan absolute inset-0 ${i === step ? "opacity-100" : "opacity-0"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- déjà à la bonne taille */}
              <img src={s.poster} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
              {moving && <video ref={(v) => { clips.current[i] = v; }} src={s.clip} muted playsInline preload="auto" tabIndex={-1} className="absolute inset-0 size-full object-cover" />}
            </div>
          ))}
          <div key={now.state} className="film-etat absolute inset-x-4 bottom-4 flex min-h-14 items-center gap-3 rounded-2xl bg-raised px-4 py-3 text-ink lg:inset-x-6 lg:bottom-6">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon name={now.icon} /></span>
            <span className="font-display text-lg font-medium">{now.state}</span>
            <span className="ml-auto text-sm tabular-nums text-muted">{step + 1} sur {steps.length}</span>
          </div>
        </div>
      </div>
      <ol ref={list} className="grid">
        {steps.map((s, i) => (
          <li key={s.title} data-active={i === step || undefined} className="film-texte grid min-h-[40svh] content-center gap-3 motion-reduce:min-h-0 motion-reduce:py-5 lg:min-h-[64svh]">
            <h3 className="text-[1.75rem] leading-tight sm:text-4xl">{s.title}</h3>
            <p className="max-w-md text-lg leading-relaxed text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
