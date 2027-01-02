"use client";

import { useEffect, useReducer } from "react";
import { isPageResponse, NUDGE_DELAYS_MS } from "@/lib/render-nudge";

/**
 * Next.js 15.5 (React 19.2 canary) : quand une page contient un <Suspense> déjà affiché, une actualisation reçue du serveur
 * reste parfois en attente (environ une fois sur sept en local) jusqu'à la prochaine mise à jour de l'écran.
 * On provoque donc cette mise à jour, sans rien afficher, à chaque réponse de page. Au repos, ce composant ne fait rien.
 * À retirer si la mesure reste à zéro sans lui après un changement de version de Next.js (docs/release/partage-verifie.md).
 */
export function RenderNudge() {
  const [, nudge] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (typeof PerformanceObserver === "undefined" || !PerformanceObserver.supportedEntryTypes?.includes("resource")) return;
    const timers = new Set<number>();
    const observer = new PerformanceObserver((list) => {
      if (!(list.getEntries() as PerformanceResourceTiming[]).some((e) => isPageResponse(e, window.location.origin))) return;
      for (const delay of NUDGE_DELAYS_MS) {
        const timer = window.setTimeout(() => { timers.delete(timer); nudge(); }, delay);
        timers.add(timer);
      }
    });
    observer.observe({ type: "resource" });
    return () => {
      observer.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);
  return null;
}
