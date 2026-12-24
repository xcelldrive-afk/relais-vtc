"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { onNativePosition, toNative } from "@/lib/native-app";

type State = "off" | "starting" | "on" | "on-app" | "denied" | "error" | "failed";
const TEXT: Record<State, string> = {
  off: "Le client voit seulement les étapes de la course.",
  starting: "Recherche de ta position…",
  on: "Le client voit ta position et ton heure d'arrivée. Garde cet écran ouvert : le partage s'arrête si tu passes sur une autre appli.",
  "on-app": "Le client voit ta position, même quand ton GPS est à l'écran. Le partage s'arrête à la fin de la course.",
  denied: "Position refusée par le téléphone. Autorise-la dans les réglages du navigateur.",
  failed: "Partage impossible pour le moment. Réessaie.",
  error: "Position non envoyée. Nouvel essai automatique.",
};

/** Partage volontaire, course par course. S'arrête avec l'écran, le bouton, ou la fin de la course (effacée en base). */
export function PositionShare({ bookingId }: { bookingId: string }) {
  const key = `relais-position-${bookingId}`;
  const [wanted, setWanted] = useState(false);
  const [state, setState] = useState<State>("off");
  const sent = useRef(0);
  const [native, setNative] = useState(false);

  // Dans l'appli mobile, c'est elle qui suit la position : elle continue en arrière-plan.
  useEffect(() => {
    if (!window.RelaisNative) return;
    setNative(true);
    const off = onNativePosition((s) => {
      if (s.state === "off" || s.bookingId !== bookingId) { setWanted(false); setState("off"); return; }
      setWanted(s.state !== "denied");
      setState(s.state === "on" ? "on-app" : s.state);
    });
    toNative({ type: "position-status" });
    return off;
  }, [bookingId]);
  const startNative = useCallback(async () => {
    setWanted(true);
    setState("starting");
    try {
      const res = await fetch(`/api/courses/${bookingId}/position/jeton`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const { token } = (await res.json()) as { token?: string };
      if (!res.ok || !token) throw new Error("jeton");
      toNative({ type: "position-start", bookingId, token });
    } catch { setWanted(false); setState("failed"); }
  }, [bookingId]);

  useEffect(() => { if (window.RelaisNative) return; try { setWanted(sessionStorage.getItem(key) === "1"); } catch { /* choix non gardé */ } }, [key]);
  useEffect(() => {
    if (native || window.RelaisNative) return;
    if (!wanted) { setState("off"); return; }
    if (!("geolocation" in navigator)) { setState("denied"); return; }
    setState("starting");
    let live = true;
    const watch = navigator.geolocation.watchPosition(async ({ coords }) => {
      if (Date.now() - sent.current < 9_000) return;
      sent.current = Date.now();
      try {
        const res = await fetch(`/api/courses/${bookingId}/position`, {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lat: coords.latitude, lon: coords.longitude }),
        });
        if (live) setState(res.ok ? "on" : "error");
      } catch { if (live) setState("error"); }
    }, (e) => live && setState(e.code === e.PERMISSION_DENIED ? "denied" : "error"), { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 });
    return () => { live = false; navigator.geolocation.clearWatch(watch); };
  }, [wanted, bookingId, native]);

  const toggle = () => {
    const next = !wanted;
    if (native) {
      if (next) { void startNative(); return; }
      toNative({ type: "position-stop" });
      setState("off");
    }
    setWanted(next);
    try { if (next) sessionStorage.setItem(key, "1"); else sessionStorage.removeItem(key); } catch { /* choix non gardé */ }
    if (!next) void fetch(`/api/courses/${bookingId}/position`, { method: "DELETE" }).catch(() => {});
  };

  return (
    <div className="grid gap-2 rounded-2xl border border-line bg-raised p-3">
      <button type="button" role="switch" aria-checked={wanted} onClick={toggle} className="flex min-h-11 items-center justify-between gap-3 text-left font-semibold">
        Partager ma position au client
        <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${wanted ? "justify-end bg-brand" : "justify-start bg-line"}`}><span className="size-5 rounded-full bg-raised" /></span>
      </button>
      <p role="status" className="text-xs text-muted">{TEXT[state]}</p>
    </div>
  );
}
