"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { onNativePosition, toNative } from "@/lib/native-app";

type State = "off" | "starting" | "on" | "on-app" | "denied" | "error" | "failed" | "stop-error";
const TEXT: Record<State, string> = {
  off: "Le client voit seulement les étapes de la course.",
  starting: "Recherche de ta position…",
  on: "Le client voit ta position et ton heure d'arrivée. Garde cet écran ouvert : le partage s'arrête si tu passes sur une autre appli.",
  "on-app": "Le client voit ta position, même quand ton GPS est à l'écran. Le partage s'arrête à la fin de la course.",
  denied: "Position refusée par le téléphone. Autorise-la dans les réglages.",
  failed: "Partage impossible pour le moment. Réessaie.",
  error: "Position non envoyée. Nouvel essai automatique.",
  "stop-error": "Les envois sont arrêtés sur ton appareil. La révocation serveur n'a pas été confirmée : réessaie l'arrêt dès que le réseau revient.",
};
const revoke = async (token: string): Promise<boolean> => {
  try {const response=await fetch("/api/position",{method:"DELETE",headers:{authorization:`Bearer ${token}`},keepalive:true});return response.ok||response.status===401||response.status===409;}catch{return false;}
};

/** Chaque activation volontaire reçoit un nouveau jeton. L'ancien ne peut pas réactiver le partage. */
export function PositionShare({ bookingId }: { bookingId: string }) {
  const [wanted, setWanted] = useState(false);
  const [state, setState] = useState<State>("off");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false), tokenRef=useRef<string|null>(null), sent=useRef(0);
  const [native,setNative]=useState(false);
  const alive=useRef(true), currentBooking=useRef(bookingId), stoppingNative=useRef(false), stopAttempt=useRef(0);
  currentBooking.current=bookingId;

  useEffect(()=>{alive.current=true;return()=>{alive.current=false;const old=tokenRef.current;tokenRef.current=null;if(!window.RelaisNative && old)void revoke(old);};},[bookingId]);
  useEffect(() => {
    if (!window.RelaisNative) return;
    setNative(true);
    const off = onNativePosition((s) => {
      if(stoppingNative.current){if(s.state!=="off"&&s.state!=="stop-error")return;stoppingNative.current=false;inFlight.current=false;setBusy(false);}
      if (s.state === "off" || s.bookingId !== bookingId) { setWanted(false); setState("off"); return; }
      setWanted(s.state!=="denied"&&s.state!=="stop-error");
      setState(s.state === "on" ? "on-app" : s.state);
    });
    toNative({ type: "position-status" });
    return off;
  }, [bookingId]);

  const start = useCallback(async () => {
    if(inFlight.current)return;
    inFlight.current=true;setBusy(true);setState("starting");
    try {
      const res = await fetch(`/api/courses/${bookingId}/position/jeton`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const { token } = (await res.json()) as { token?: string };
      if (!res.ok || !token) throw new Error("jeton");
      if(!alive.current||currentBooking.current!==bookingId){await revoke(token);return;}
      tokenRef.current=token;sent.current=0;setWanted(true);
      if (window.RelaisNative) { toNative({ type: "position-start", bookingId, token }); }
    } catch { if(alive.current){setWanted(false);setState("failed");} }
    finally { inFlight.current=false;if(alive.current)setBusy(false); }
  }, [bookingId]);

  useEffect(() => {
    if (native || window.RelaisNative || !wanted) return;
    const token=tokenRef.current;if(!token)return;
    if (!("geolocation" in navigator)) { setWanted(false);setState("denied");void revoke(token);return; }
    let live=true;
    const watch = navigator.geolocation.watchPosition(async ({ coords }) => {
      if (!live || Date.now() - sent.current < 9_000) return;
      sent.current = Date.now();
      try {
        const res = await fetch("/api/position", { method:"POST", headers:{"content-type":"application/json",authorization:`Bearer ${token}`}, body:JSON.stringify({lat:coords.latitude,lon:coords.longitude}) });
        if(!live)return;
        if(res.status===401 || res.status===409){setWanted(false);setState("off");if(tokenRef.current===token)tokenRef.current=null;}
        else setState(res.ok?"on":"error");
      } catch { if (live) setState("error"); }
    }, (e) => {if(!live)return;if(e.code===e.PERMISSION_DENIED){setWanted(false);setState("denied");void revoke(token);}else setState("error");}, { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 });
    const hide=()=>{if(tokenRef.current===token)void revoke(token);};window.addEventListener("pagehide",hide);
    return () => { live=false;navigator.geolocation.clearWatch(watch);window.removeEventListener("pagehide",hide); };
  }, [wanted, bookingId, native]);

  const stop = async()=>{
    if(inFlight.current)return;inFlight.current=true;setBusy(true);setWanted(false);
    const token=tokenRef.current;
    if(native){const attempt=++stopAttempt.current;stoppingNative.current=true;toNative({type:"position-stop"});if(token)void revoke(token);
      window.setTimeout(()=>{if(attempt===stopAttempt.current&&stoppingNative.current&&alive.current){stoppingNative.current=false;inFlight.current=false;setBusy(false);setState("stop-error");}},10000);return;}
    const ok=!token||await revoke(token);if(ok&&tokenRef.current===token)tokenRef.current=null;
    if(alive.current){setState(ok?"off":"stop-error");setBusy(false);}inFlight.current=false;
  };
  const toggle=()=>{if(wanted||state==="stop-error")void stop();else void start();};
  return (
    <div className="grid gap-2 rounded-2xl border border-line bg-raised p-3">
      <button type="button" role="switch" aria-checked={wanted} disabled={busy} onClick={toggle} className="flex min-h-11 items-center justify-between gap-3 text-left font-semibold disabled:opacity-60">
        {state==="stop-error"?"Réessayer l’arrêt du partage":"Partager ma position au client"}
        <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${wanted ? "justify-end bg-brand" : "justify-start bg-line"}`}><span className="size-5 rounded-full bg-raised" /></span>
      </button>
      <p role="status" className="text-xs text-muted">{TEXT[state]}</p>
    </div>
  );
}
