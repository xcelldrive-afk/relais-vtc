"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { RideStep } from "@/lib/home-content";

/** Même condition que dans globals.css (.trajet). Sinon : une image fixe et la liste des étapes. */
export const RIDE_MOTION_QUERY = "(prefers-reduced-motion: no-preference) and (min-height: 30rem)";
/** Fin du défilement gardée pour lire la dernière étape, voiture à l'arrêt. */
const HOLD = .92;

/** L'étape affichée : au plus proche, sauf la dernière, qui attend que la voiture arrive. */
export const stepAt = (p: number, last: number): number => (p * last > last - .28 ? last : Math.max(0, Math.min(last - 1, Math.round(p * last))));

/**
 * Votre course au fil du défilement : la voiture quitte l'aéroport au crépuscule et arrive au lever du jour.
 * Le dessin est décoratif ; tout le texte est dans la page. Il ne se redessine que si la page défile, et jamais hors de l'écran.
 */
export function NightRide({ title, steps, end }: { title: string; steps: readonly RideStep[]; /** Action de la dernière étape. */ end?: ReactNode }) {
  const track = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), [step, setStep] = useState(0), last = steps.length - 1;
  useEffect(() => {
    const el = track.current, art = canvas.current, ctx = art?.getContext("2d");
    if (!el || !art || !ctx) return;
    const media = matchMedia(RIDE_MOTION_QUERY);
    let frame = 0, at = -1, before = 0, w = 0, h = 0, seen = false, dead = false, finest = 2, slow = 0, draw: typeof import("@/lib/night-drive").drawNightDrive | null = null;
    const paint = (now: number) => {
      frame = 0;
      if (!draw || !w) return;
      if (!media.matches) { at = -1; draw(ctx, { w, h, p: .4 }); return; }
      const r = el.getBoundingClientRect(), room = r.height - innerHeight, goal = Math.min(1, Math.max(0, -r.top / Math.max(1, room)) / HOLD), dt = Math.min(64, now - (before || now - 16));
      at = at < 0 ? goal : at + (goal - at) * (1 - Math.exp(-dt / 90)); before = now;
      if (Math.abs(goal - at) < .0004) at = goal;
      draw(ctx, { w, h, p: at }); setStep(stepAt(at, last));
      // Appareil lent : moins de détails plutôt que des saccades.
      slow = dt > 30 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 10 && finest > .75) { finest = finest > 1 ? 1 : .75; slow = 0; measure(); }
      if (at !== goal && seen) frame = requestAnimationFrame(paint); else before = 0;
    };
    const ask = () => { if (seen) frame ||= requestAnimationFrame(paint); };
    const measure = () => { const dpr = Math.min(devicePixelRatio || 1, innerWidth > 900 ? 1.5 : 2, finest); w = art.clientWidth; h = art.clientHeight; art.width = Math.round(w * dpr); art.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ask(); };
    const size = new ResizeObserver(measure); size.observe(art);
    // Le dessin n'est chargé qu'à l'approche de la section.
    const near = new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting; if (!seen) return;
      if (draw) return ask();
      void import("@/lib/night-drive").then((m) => { if (dead) return; draw = m.drawNightDrive; ask(); }).catch(() => { /* Sans le dessin, la page reste complète. */ });
    }, { rootMargin: "60% 0px" });
    near.observe(el);
    const changed = () => { at = -1; if (!media.matches) setStep(0); measure(); };
    media.addEventListener("change", changed); addEventListener("scroll", ask, { passive: true });
    return () => { dead = true; size.disconnect(); near.disconnect(); cancelAnimationFrame(frame); media.removeEventListener("change", changed); removeEventListener("scroll", ask); };
  }, [last]);
  /** Au clavier, l'action de la dernière étape amène la scène jusqu'à elle. */
  const toEnd = () => { const el = track.current; if (el && matchMedia(RIDE_MOTION_QUERY).matches) scrollTo({ top: el.getBoundingClientRect().bottom + scrollY - innerHeight }); };
  return (
    <section ref={track} aria-labelledby="course" className="trajet bg-deep" style={{ "--n": last } as CSSProperties}>
      <noscript><style>{".trajet{height:auto!important}.trajet-scene{position:static!important;height:auto!important}.trajet-etapes{display:grid!important;gap:2.5rem}.trajet-etape{position:static!important;opacity:1!important;transform:none!important;visibility:visible!important}.trajet-dessin,.trajet-avance{display:none!important}"}</style></noscript>
      <div className="trajet-scene">
        <canvas ref={canvas} aria-hidden="true" className="trajet-dessin" />
        <div className="trajet-texte">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <h2 id="course" className="scroll-mt-24 text-lg !font-medium !tracking-tight text-mist sm:text-xl">{title}</h2>
            <span aria-hidden="true" className="trajet-avance">{steps.map((s, i) => <i key={s.title} data-passe={i <= step || undefined} />)}</span>
          </div>
          <ol className="trajet-etapes" onFocus={toEnd}>
            {steps.map((s, i) => (
              <li key={s.title} data-ici={i === step || undefined} data-avant={i < step || undefined} className="trajet-etape">
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                {i === last && end}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
