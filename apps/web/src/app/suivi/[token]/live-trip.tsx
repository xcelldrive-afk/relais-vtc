"use client";

import { useEffect, useState } from "react";
import { RibbonMap } from "@/components/ribbon-map";
import type { LiveTrip } from "@/lib/live-ride-types";
import { freshLiveTrip, liveSummary } from "@/lib/live-summary";

const EVERY_MS = 10_000;

/** Carte du suivi : interrogée seulement quand la page est visible et la course en cours. */
export function LiveTripPanel({ token, initial }: { token: string; initial: LiveTrip }) {
  const [trip, setTrip] = useState(initial);
  const [now, setNow] = useState<number | null>(null);
  const live = ["en_route", "arrived", "on_board"].includes(initial.status);
  useEffect(() => setTrip(initial), [initial]);
  useEffect(() => {
    setNow(Date.now());
    if (!live) return;
    let stopped = false;
    const read = async () => {
      if (document.visibilityState !== "visible") return;
      setNow(Date.now());
      try {
        const res = await fetch(`/api/suivi/${token}/position`, { cache: "no-store" });
        if (res.ok && !stopped) setTrip((await res.json()) as LiveTrip);
      } catch { /* réseau coupé : on réessaie au prochain passage */ }
    };
    const timer = window.setInterval(read, EVERY_MS);
    document.addEventListener("visibilitychange", read);
    return () => { stopped = true; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [token, live]);

  const visibleTrip=freshLiveTrip(trip,now);
  if (!visibleTrip.pickup && !visibleTrip.car) return null;
  const text = liveSummary(visibleTrip, now);
  return (
    <section aria-label="Suivi sur la carte" className="relais-reveal overflow-hidden rounded-[1.5rem] border border-hairline bg-raised">
      <RibbonMap trip={visibleTrip} />
      <div className="p-5">
        <p className="font-display text-2xl font-bold">{text.title}</p>
        <p className="mt-1 text-sm text-muted">{text.detail}</p>
      </div>
    </section>
  );
}
