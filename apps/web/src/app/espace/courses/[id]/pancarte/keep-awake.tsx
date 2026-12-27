"use client";

import { useEffect } from "react";

/** Garde l'écran allumé tant que la pancarte est affichée (si le navigateur le permet). */
export function KeepAwake() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    let live = true;
    const request = async () => {
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
        if (nav.wakeLock && document.visibilityState === "visible") {
          const l = await nav.wakeLock.request("screen");
          if (live) lock = l;
          else void l.release();
        }
      } catch {
        // Refusé ou non pris en charge : la pancarte reste affichée, l'écran peut s'éteindre.
      }
    };
    void request();
    const onVisible = () => void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => {});
    };
  }, []);
  return null;
}
