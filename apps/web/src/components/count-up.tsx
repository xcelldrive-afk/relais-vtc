"use client";

import { formatEuros } from "@relais/shared";
import { useEffect, useRef, useState } from "react";

/** Montant qui défile jusqu'à sa valeur. Le serveur affiche toujours le montant exact ; aucun défilement si le mouvement est réduit. */
export function CountUp({ cents, from = 0 }: { cents: number; from?: number }) {
  const [shown, setShown] = useState(cents);
  const last = useRef(from);
  useEffect(() => {
    const start = last.current;
    last.current = cents;
    if (start === cents || matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(cents); return; }
    const t0 = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 700));
      setShown(k === 1 ? cents : Math.round(start + (cents - start) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); setShown(cents); };
  }, [cents]);
  return <><span aria-hidden="true">{formatEuros(shown)}</span><span className="sr-only">{formatEuros(cents)}</span></>;
}
