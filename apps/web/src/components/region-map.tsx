"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { project, type RegionShape } from "@/lib/france-map";

export type MapPlace = { id: string; name: string; note: string; lat: number; lon: number; kind: "aeroport" | "gare" | "evenement"; /** Réservation préremplie, seulement si un chauffeur travaille dans la région. */ to?: string; from?: string; /** Page du lieu, quand une ville desservie en a une. */ page?: string; /** Hors du contour : dans la liste, pas sur la carte. */ off?: boolean };
type Section = { title: string; id: string; places: MapPlace[] };

const GLYPH = { aeroport: "m-6 1.500 5 1.200 2 4 1.500-.600-.700-4.500 3.300-2.600c1-1.100 1-2.300 0-2.800-.700-.500-1.800 0-2.500.700l-3 2.800-4.600-.700z", gare: "M-3.500-5.500h7A1.500 1.500 0 0 1 5-4v6a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1-5 2v-6a1.500 1.500 0 0 1 1.500-1.500zM-5-1H5M-3 6l1-2.500M3 6 2 3.500" };

/** Écarte les repères qui se recouvrent (une gare et son aéroport, par exemple) : la carte situe, elle ne mesure pas. */
export function spread(points: { x: number; y: number }[], gap: number): { x: number; y: number }[] {
  const out = points.map((p) => ({ ...p }));
  for (let n = 0; n < 40; n++) out.forEach((a, i) => out.slice(i + 1).forEach((b) => {
    const dx = b.x - a.x || .01, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= gap) return;
    const k = (gap - d) / d / 2;
    a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k;
  }));
  return out;
}

/** Une région, ses aéroports et ses gares. Chaque point répond à sa ligne, et inversement. */
export function RegionMap({ shape, sections, events }: { shape: RegionShape; sections: Section[]; events: MapPlace[] }) {
  const [on, setOn] = useState<string | null>(null);
  const [x, y, w, h] = shape.box, side = Math.max(w, h) * 1.16, unit = side / 400;
  const at = (id: string) => ({ onPointerEnter: () => setOn(id), onPointerLeave: () => setOn(null) });
  const places = useMemo(() => sections.flatMap((s) => s.places).filter((p) => !p.off), [sections]), spots = useMemo(() => spread(places.map(project), unit * 23), [places, unit]);
  const shown = [...places, ...events].find((p) => p.id === on);
  const kinds = new Set(places.map((p) => p.kind));
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-20">
      <div className="lg:sticky lg:top-24">
        <svg aria-hidden="true" focusable="false" viewBox={`${x + w / 2 - side / 2} ${y + h / 2 - side / 2} ${side} ${side}`} className="mx-auto w-full max-w-sm overflow-visible lg:max-w-none">
          <path d={shape.d} className="carte-fond" style={{ strokeWidth: unit }} />
          {[...events, ...places].map((p, i) => {
            const c = i < events.length ? project(p) : spots[i - events.length]!, hot = on === p.id;
            return (
              <g key={p.id} transform={`translate(${c.x} ${c.y}) scale(${unit})`} {...at(p.id)}>
                <circle r="16" fill="transparent" />
                <g className="carte-point" data-kind={p.kind} data-on={hot || undefined}>
                  <circle r={p.kind === "evenement" ? 4.5 : 10} />
                  {p.kind !== "evenement" && <path d={GLYPH[p.kind]} fill="none" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />}
                </g>
              </g>
            );
          })}
        </svg>
        <p aria-hidden="true" className="mt-4 min-h-6 text-center text-sm text-muted">{shown ? shown.name : <><span className="carte-legende bg-brand" />{kinds.size > 1 ? "aéroports et gares" : kinds.has("gare") ? "gares" : "aéroports"}{events.length > 0 && <><span className="carte-legende ml-4 bg-accent" />événements</>}</>}</p>
      </div>
      <div className="grid gap-14">
        {sections.map((s) => (
          <section key={s.id} aria-labelledby={s.id} className="scroll-mt-24">
            <h2 id={s.id} className="scroll-mt-24 text-3xl sm:text-4xl">{s.title}</h2>
            <ul className="mt-5 border-t border-hairline">
              {s.places.map((p) => (
                <li key={p.id} id={p.id} data-on={on === p.id || undefined} {...at(p.id)} className="epure-ligne scroll-mt-28 border-b border-hairline px-3 py-3.5">
                  <h3 className="font-medium">{p.page ? <Link href={p.page} className="hover:underline">{p.name}</Link> : p.name}</h3>
                  {p.note && <p className="text-sm text-muted">{p.note}</p>}
                  {p.to && p.from && <p className="mt-1 flex flex-wrap gap-x-6">
                    <Link href={p.to} prefetch={false} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">Y aller<span className="sr-only"> : {p.name}</span></Link>
                    <Link href={p.from} prefetch={false} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">En partir<span className="sr-only"> : {p.name}</span></Link>
                  </p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
