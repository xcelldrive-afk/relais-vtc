"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { seeded } from "@/lib/fibres";
import type { RideStep } from "@/lib/home-content";
import { Icon } from "./icons";

export const STORY_MOTION_QUERY="(prefers-reduced-motion: no-preference) and (min-height: 34rem) and (min-width: 48rem)";

/** Le ruban du logo, d'étape en étape : haut, bas, haut, bas. Les écarts `a`, `b`, `c` ouvrent le faisceau entre deux étapes, jamais sur une étape. */
const strand = (a: number, b: number, c: number) => {
  const half = (x: number, from: number, to: number) => { const s = Math.sign(to - from) * 45, m = 50 + c; return `C${x + 30} ${from + a} ${x + 42} ${m - s} ${x + 50} ${m}C${x + 58} ${m + s} ${x + 70} ${to + b} ${x + 100} ${to}`; };
  return `M0 0${half(0, 0, 100)}${half(100, 100, 0)}${half(200, 0, 100)}`;
};
const MAIN = strand(0, 0, 0);
const rnd = seeded(7);
const STRANDS = Array.from({ length: 16 }, () => ({ d: strand(Math.round((rnd() - .5) * 90), Math.round((rnd() - .5) * 90), Math.round((rnd() - .5) * 26)), o: Math.round((.18 + rnd() * .4) * 100) / 100 }));

/** Le défilement ralentit sur chaque étape et file entre deux. */
export function pace(s: number, last: number): number {
  const i = Math.min(last - 1, Math.max(0, Math.floor(s))), t = Math.min(1, Math.max(0, (s - i - .22) / .56));
  return i + t * t * (3 - 2 * t);
}

/**
 * Votre course au fil du défilement : une lumière avance sur le ruban et s'arrête à chaque étape.
 * Tout le texte est dans la page. Mouvement réduit, petit écran en largeur ou script absent : une simple liste (globals.css).
 */
export function RideStory({ title, steps, end }: { title: string; steps: readonly RideStep[]; /** Action de la dernière étape. */ end?: ReactNode }) {
  const track = useRef<HTMLElement>(null), world = useRef<HTMLDivElement>(null), line = useRef<SVGPathElement>(null), [step, setStep] = useState(0);
  const last = steps.length - 1;
  useEffect(() => {
    const el = track.current, move = world.current, path = line.current;
    if (!el || !move || !path || last<1) return;
    const media=matchMedia(STORY_MOTION_QUERY);
    let cleanup:(()=>void)|undefined;
    const start=()=>{
    const long = path.getTotalLength(), table = Array.from({ length: 241 }, (_, i) => path.getPointAtLength(long * i / 240));
    const heightAt = (x: number) => { const j = table.findIndex((p) => p.x >= x); if (j <= 0) return table[j < 0 ? 240 : 0]!.y; const a = table[j - 1]!, b = table[j]!; return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x || 1); };
    let frame = 0, at = -1, before = 0;
    const paint = (now: number) => {
      frame = 0;
      const r = el.getBoundingClientRect(), room = r.height - innerHeight;
      if (room < 10) return;
      const goal = Math.min(1, Math.max(0, -r.top / room)) * last, dt = Math.min(64, now - (before || now - 16));
      at = at < 0 ? goal : at + (goal - at) * (1 - Math.exp(-dt / 110)); before = now;
      if (Math.abs(goal - at) < .001) at = goal;
      const s = pace(at, last);
      move.style.setProperty("--p", (s / last).toFixed(4)); move.style.setProperty("--y", (heightAt(s * 100) / 100).toFixed(4));
      setStep(Math.min(last, Math.floor(s + .12)));
      if (at !== goal) frame = requestAnimationFrame(paint); else before = 0;
    };
    const ask = () => { frame ||= requestAnimationFrame(paint); };
    ask(); addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
    };
    const sync=()=>{
      cleanup?.();cleanup=undefined;
      if(media.matches) cleanup=start();
      else {move.style.removeProperty("--p");move.style.removeProperty("--y");setStep(0);}
    };
    sync();media.addEventListener("change",sync);
    return ()=>{cleanup?.();media.removeEventListener("change",sync);};
  }, [last]);
  /** Au clavier, le lien de la dernière étape amène la scène jusqu'à lui. */
  const toEnd = () => { const el = track.current; if (el && matchMedia(STORY_MOTION_QUERY).matches && el.offsetHeight > innerHeight * 2) scrollTo({ top: el.getBoundingClientRect().bottom + scrollY - innerHeight }); };
  return (
    <section ref={track} aria-labelledby="course" className="recit bg-deep text-surface" style={{ "--n": last } as CSSProperties}>
      <noscript><style>{".recit{height:auto!important}.recit-scene{position:static!important;height:auto!important}.recit-monde{position:static!important;transform:none!important;display:grid!important;gap:3rem}.recit-etape{position:static!important;width:auto!important}.recit-trait{display:none}"}</style></noscript>
      <div className="recit-scene overflow-clip">
        <div className="mx-auto w-full max-w-6xl px-5"><h2 id="course" className="recit-titre max-w-[22ch] scroll-mt-24 text-balance">{title}</h2></div>
        <div ref={world} className="recit-monde">
          <div aria-hidden="true" className="recit-trait">
            <svg focusable="false" viewBox="0 0 300 100" preserveAspectRatio="none" fill="none" className="recit-piste"><path ref={line} d={MAIN} vectorEffect="non-scaling-stroke" /></svg>
            <svg focusable="false" viewBox="0 0 300 100" preserveAspectRatio="none" fill="none" className="recit-fibres">
              {STRANDS.map((x) => <path key={x.d} d={x.d} vectorEffect="non-scaling-stroke" strokeOpacity={x.o} />)}
              <path d={MAIN} vectorEffect="non-scaling-stroke" className="recit-ame" />
            </svg>
            <span className="recit-lumiere" />
          </div>
          <ol className="contents" onFocus={toEnd}>
            {steps.map((s, i) => (
              <li key={s.title} data-passe={i <= step || undefined} data-ici={i === step || undefined} className="recit-etape" style={{ "--i": i, "--bas": i % 2 } as CSSProperties}>
                <span className="recit-gare"><Icon name={s.icon} className="size-8" /></span>
                <div className="recit-texte">
                  <h3>{s.title}</h3>
                  <p className="mt-4 max-w-[30rem] text-lg leading-relaxed text-mist sm:text-xl">{s.text}</p>
                  {i === last && end}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
