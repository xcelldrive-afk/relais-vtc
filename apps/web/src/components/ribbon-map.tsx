"use client";

import { useEffect, useRef, useState } from "react";
import type { LiveTrip } from "@/lib/live-ride-types";
import { fitFrame, frameTiles, toPixel, type Frame } from "@/lib/map-frame";

/** Carte légère : fond public IGN, trajet dessiné en ruban, voiture qui glisse d'une position à l'autre. */
export function RibbonMap({ trip }: { trip: LiveTrip }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [frame, setFrame] = useState<Frame | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const o = new ResizeObserver(() => setSize({ width: Math.min(el.clientWidth, 1200), height: Math.min(el.clientHeight, 600) }));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const target = trip.status === "on_board" ? trip.dropoff : trip.pickup;
  const shown = [...(trip.car ? [trip.car, target] : [trip.pickup, trip.dropoff]), ...(trip.route?.line ?? [])].filter((p) => p !== null);
  const signature = JSON.stringify([shown, size]);
  useEffect(() => {
    setFrame((old) => {
      const next = fitFrame(shown, size.width, size.height);
      if (!next || !old || old.width !== next.width || old.height !== next.height || old.zoom !== next.zoom) return next;
      // Même zoom : on garde le cadre tant que tout reste visible, la voiture avance sans que la carte saute.
      const visible = shown.every((p) => { const { x, y } = toPixel(p, old); return x > 28 && y > 28 && x < old.width - 28 && y < old.height - 28; });
      return visible ? old : next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `signature` résume les points et la taille
  }, [signature]);

  const at = (p: LiveTrip["car"]) => (p && frame ? toPixel(p, frame) : null);
  const car = at(trip.car), pickup = at(trip.pickup), dropoff = at(trip.dropoff);
  const line = frame ? (trip.route?.line ?? []).map((p) => toPixel(p, frame)) : [];
  const d = line.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");

  return (
    <div ref={box} role="img" aria-label={trip.car ? "Carte : position de votre chauffeur et trajet restant" : "Carte du trajet prévu"} className="bg-sunken"
      // En style direct : la carte garde sa taille même si la feuille de style ne charge pas.
      style={{ position: "relative", overflow: "hidden", height: "clamp(18rem, 45vw, 24rem)" }}>
      {frame && <>
        {frameTiles(frame).map((t) => (
          // eslint-disable-next-line @next/next/no-img-element -- tuiles publiques IGN, déjà à la bonne taille
          <img key={t.key} src={t.src} alt="" width={256} height={256} referrerPolicy="no-referrer" draggable={false}
            onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
            className="relais-tuile pointer-events-none absolute max-w-none select-none" style={{ left: t.x, top: t.y }} />
        ))}
        <svg aria-hidden="true" className="absolute inset-0 size-full">
          {d && <><path d={d} fill="none" stroke="var(--surface-raised)" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
            <path d={d} fill="none" stroke="var(--brand)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></>}
          {pickup && (!trip.car || trip.status !== "on_board") && <g transform={`translate(${pickup.x} ${pickup.y})`}><circle r="11" fill="var(--surface-raised)" stroke="var(--brand)" strokeWidth="4" /><circle r="4" fill="var(--brand)" /></g>}
          {dropoff && (!trip.car || trip.status === "on_board") && <g transform={`translate(${dropoff.x} ${dropoff.y})`}><rect x="-10" y="-10" width="20" height="20" rx="5" fill="var(--brand)" stroke="var(--surface-raised)" strokeWidth="3" /></g>}
        </svg>
        {car && <span aria-hidden="true" className="absolute left-0 top-0 transition-transform duration-[9000ms] ease-linear motion-reduce:transition-none" style={{ transform: `translate(${car.x - 22}px, ${car.y - 22}px)` }}>
          <span className="grid size-11 place-items-center rounded-full border-[3px] border-raised bg-accent text-[#12181d] shadow-lg">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 11l2-5h10l2 5M3 12.5 5 11h14l2 1.5V18H3zM6 18v2m12-2v2M6.5 14.5h1.5m8 0h1.5" /></svg>
          </span>
        </span>}
      </>}
      <span className="absolute bottom-1.5 right-1.5 rounded bg-raised px-1.5 py-0.5 text-[11px] text-muted">© IGN</span>
    </div>
  );
}
