"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * Glisser pour confirmer, à placer dans un <form>. Évite un appui accidentel au volant.
 * Un bouton classique reste toujours disponible dessous (clavier, lecteur d'écran, gestes difficiles).
 */
export function SlideToConfirm({ label, pendingLabel, plainLabel }: { label: string; pendingLabel: string; plainLabel: string }) {
  const { pending } = useFormStatus();
  const track = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const [x, setX] = useState(0);
  const room = () => (track.current ? track.current.clientWidth - 64 : 0);

  const end = () => {
    if (start.current === null) return;
    start.current = null;
    if (room() > 0 && x >= room() * 0.88) {
      setX(room());
      navigator.vibrate?.(30);
      track.current?.closest("form")?.requestSubmit();
      // Si l'action est refusée, la poignée revient au départ.
      window.setTimeout(() => setX(0), 1500);
    } else setX(0);
  };

  return (
    <div className="grid gap-2">
      <div ref={track} aria-hidden="true" className="relative h-16 touch-pan-y select-none overflow-hidden rounded-2xl bg-brand-soft">
        <div className="absolute inset-y-0 left-0 rounded-2xl bg-brand" style={{ width: x + 64, opacity: 0.35 }} />
        <span className="absolute inset-0 grid place-items-center pl-14 pr-3 text-center text-base font-bold text-ink">{pending ? pendingLabel : label}</span>
        <div
          onPointerDown={(e) => { if (!pending) { start.current = e.clientX - x; e.currentTarget.setPointerCapture(e.pointerId); } }}
          onPointerMove={(e) => { if (start.current !== null) setX(Math.min(room(), Math.max(0, e.clientX - start.current))); }}
          onPointerUp={end}
          onPointerCancel={() => { start.current = null; setX(0); }}
          className={`absolute left-1 top-1 grid size-14 cursor-grab touch-none place-items-center rounded-xl bg-brand text-brand-ink ${start.current === null ? "transition-transform duration-200 motion-reduce:transition-none" : ""}`}
          style={{ transform: `translateX(${x}px)` }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m6 5 7 7-7 7m6-14 7 7-7 7" /></svg>
        </div>
      </div>
      <button type="submit" disabled={pending} className="min-h-11 rounded-xl text-sm font-semibold text-muted underline disabled:opacity-60">
        {pending ? pendingLabel : plainLabel}
      </button>
    </div>
  );
}
