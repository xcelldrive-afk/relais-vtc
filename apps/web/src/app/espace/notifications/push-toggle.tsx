"use client";

import { useEffect, useState } from "react";

type State = "checking" | "unsupported" | "off" | "on" | "denied" | "busy" | "error";
const TEXT: Record<State, string> = {
  checking: "Vérification de ce téléphone…",
  unsupported: "Ce navigateur ne les accepte pas. Sur iPhone, ajoute d'abord Relais VTC à l'écran d'accueil, puis ouvre-le depuis l'icône.",
  off: "Sois prévenu d'une course proposée, même quand l'appli est fermée.",
  on: "Activées sur cet appareil. L'écran verrouillé montre la date et le montant, jamais l'adresse ni le client.",
  denied: "Refusées par le téléphone. Autorise les notifications de Relais VTC dans ses réglages.",
  busy: "Un instant…",
  error: "Activation impossible pour le moment. Réessaie plus tard.",
};
const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "=")), (c) => c.charCodeAt(0));

export function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("checking");
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { setState("unsupported"); return; }
    if (Notification.permission === "denied") { setState("denied"); return; }
    navigator.serviceWorker.getRegistration("/").then((r) => r?.pushManager.getSubscription()).then((s) => setState(s ? "on" : "off"), () => setState("off"));
  }, []);

  const enable = async () => {
    setState("busy");
    try {
      if ((await Notification.requestPermission()) !== "granted") { setState(Notification.permission === "denied" ? "denied" : "off"); return; }
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) });
      const res = await fetch("/api/notifications/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub) });
      if (!res.ok) { await sub.unsubscribe(); throw new Error("refus"); }
      setState("on");
    } catch { setState("error"); }
  };
  const disable = async () => {
    setState("busy");
    try {
      await fetch("/api/notifications/push", { method: "DELETE" });
      await (await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription())?.unsubscribe();
      setState("off");
    } catch { setState("error"); }
  };
  const canAct = state === "off" || state === "on" || state === "error";
  return (
    <section aria-label="Notifications sur ce téléphone" className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
      <div><h2 className="font-display text-lg font-bold">Sur ce téléphone</h2><p role="status" className="mt-1 text-sm text-muted">{TEXT[state]}</p></div>
      {canAct && <button type="button" onClick={state === "on" ? disable : enable} className={`min-h-12 rounded-xl px-4 font-bold ${state === "on" ? "border border-line" : "bg-brand text-brand-ink"}`}>{state === "on" ? "Désactiver sur cet appareil" : "Activer les notifications"}</button>}
    </section>
  );
}
