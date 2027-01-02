"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { Place, Point } from "@/lib/address-search";
import { decodeAddressResponse } from "@/lib/address-consent";
import { localDateLabel } from "@/lib/local-date-label";
import type { Dialog, Side, Slot } from "@/lib/voice/dialog";
import type { SavedPlace } from "@/lib/saved-places";
import { hush, say, useSpeech } from "@/lib/voice/speech";

type Talk = typeof import("@/lib/voice/dialog") & typeof import("@/lib/voice/places");
export type VoiceRide = { from: Place; to: Place; pickupAt: string; passengers: number; luggage: number | null; back: boolean };

const lookup = (signal: AbortSignal) => async (query: string, near: Point | null): Promise<Place[] | null> => {
  const res = await fetch("/api/adresses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: query, ignOnly: true, ...(near ? { origin: near } : {}) }), signal });
  const { places, error } = decodeAddressResponse(await res.json(), !!near);
  return error ? null : places.filter((p): p is Place => "lat" in p);
};

const ERRORS = { refused: "Le micro n’est pas disponible ici. Écrivez votre réponse, ou dictez-la avec le micro de votre clavier.", silent: "Rien entendu. Touchez le micro et parlez.", failed: "Le micro s’est arrêté. Touchez-le pour recommencer, ou écrivez." };

/** Réserver en parlant : une phrase, puis une question à la fois. Le récapitulatif se valide à l'écran, jamais à la voix. */
export function VoiceTrip({ onReady, onOpen, saved }: { saved?: readonly SavedPlace[]; onReady: (ride: VoiceRide) => void; onOpen?: (open: boolean) => void }) {
  const [talk, setTalk] = useState<Talk | null>(null), [d, setD] = useState<Dialog | null>(null);
  const [voice, setVoice] = useState(false), [text, setText] = useState("");
  const title = useRef<HTMLHeadingElement>(null), answer = useRef<HTMLInputElement>(null);
  const hear = (texts: string[]) => { if (talk) { setD((now) => now && talk.hearBest(now, texts, new Date())); setText(""); } };
  const mic = useSpeech(hear);
  const step = useMemo(() => (talk && d ? talk.stepOf(d) : null), [talk, d]), prompt = useMemo(() => (talk && d ? talk.promptOf(d) : null), [talk, d]);
  const { start, stop } = mic, refused = mic.error === "refused", spoken = voice && !refused;

  async function open(withVoice: boolean) {
    // Le micro part dans le geste du client, avant le chargement : sinon Safari le refuse.
    if (withVoice) { setVoice(true); start(); }
    const [dialog, places] = await Promise.all([import("@/lib/voice/dialog"), import("@/lib/voice/places")]), m = { ...dialog, ...places };
    setTalk(m); setD(m.newDialog(saved)); onOpen?.(true);
  }
  function close() { stop(); setVoice(false); setD(null); setText(""); onOpen?.(false); }

  const query = step?.kind === "search" ? step.query : "", side: Side = step?.kind === "search" ? step.side : "from";
  const near = talk && d && query ? talk.nearOf(d, side) : null, lat = near?.lat, lon = near?.lon;
  useEffect(() => {
    if (!query || !talk) return;
    const ctl = new AbortController();
    void talk.findPlaces(query, lat === undefined || lon === undefined ? null : { lat, lon }, lookup(ctl.signal)).catch(() => null)
      .then((r) => { if (!ctl.signal.aborted) setD((now) => now && talk.receive(now, side, r?.places ?? null, r?.sure)); });
    return () => ctl.abort();
  }, [query, side, lat, lon, talk]);

  // À la voix : la question est lue, puis le micro se rouvre. Le récapitulatif est lu, sans rien attendre.
  const line = prompt?.say ?? "", kind = step?.kind ?? "start", turn = d;
  useEffect(() => {
    if (!spoken || !turn?.started && !turn?.error || kind === "search") return;
    return say(line, () => { if (kind !== "recap") start(); });
  }, [spoken, line, kind, turn, start]);
  // En écrivant, le clavier reste ouvert d'une question à l'autre ; sinon la nouvelle question est annoncée.
  useEffect(() => {
    if (kind === "search" || (kind === "start" && spoken)) return;
    (!spoken && answer.current ? answer.current : title.current)?.focus({ preventScroll: true });
  }, [kind, prompt?.title, spoken]);

  if (!d || !talk || !step || !prompt) return (
    <section aria-labelledby="parler" className="grid gap-4 rounded-2xl bg-deep p-5 text-sand">
      <div><h2 id="parler" className="text-xl">Réservez en parlant</h2><p className="mt-1 text-mist">{saved?.some((s) => s.kind === "home") ? "« Demain à 14 h 30, de chez moi à la gare de Nantes, deux personnes. »" : "« Demain à 14 h 30, de la gare de Nantes à La Baule, deux personnes. »"}</p></div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        {mic.supported ? <button type="button" onClick={() => void open(true)} className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-mint px-5 text-lg font-semibold text-deep"><Icon name="mic" className="size-6" />Parler</button> : null}
        <button type="button" onClick={() => void open(false)} className={`min-h-14 rounded-xl px-5 font-semibold ${mic.supported ? "border border-mist/40" : "col-span-2 bg-mint text-deep"}`}>{mic.supported ? "Écrire" : "Écrire ou dicter mon trajet"}</button>
      </div>
    </section>
  );

  const rows: { slot: Slot; label: string; value: string }[] = [
    { slot: "from", label: "Départ", value: d.from?.label ?? "" }, { slot: "to", label: "Arrivée", value: d.to?.label ?? "" },
    { slot: "when", label: "Date et heure", value: d.pickupAt ? localDateLabel(d.pickupAt) : "" }, { slot: "passengers", label: "Passagers", value: d.passengers ? String(d.passengers) : "" },
  ];
  const known = rows.filter((r) => r.value), recap = step.kind === "recap";
  const note = d.error || (mic.error && !mic.listening ? ERRORS[mic.error] : "");
  return (
    <section aria-labelledby="dialogue" className="grid gap-5 rounded-2xl bg-deep p-5 text-sand">
      <div className="flex items-start justify-between gap-3">
        <h2 id="dialogue" ref={title} tabIndex={-1} style={{ outline: "none" }} className="text-2xl leading-tight">{prompt.title}</h2>
        <button type="button" onClick={close} className="-mr-2 -mt-1 min-h-11 shrink-0 px-2 text-sm font-semibold text-mist underline underline-offset-4">Fermer</button>
      </div>
      <div role="status" className={note ? "rounded-xl bg-accent-soft p-3 text-ink" : "sr-only"}>
        {note && <p>{note}</p>}
        {d.error && d.missed && <p className="mt-1 break-words text-sm">J’ai entendu : « {d.missed} »</p>}
      </div>
      {d.error && d.missed && !recap && <button type="button" onClick={() => { stop(); hush(); setText(d.missed); answer.current?.focus(); }} className="-mt-2 min-h-11 justify-self-start text-sm font-semibold underline underline-offset-4">Corriger la phrase</button>}

      {step.kind === "choose" && <ul className="grid gap-2">{step.places.map((p, i) => (
        <li key={`${p.label}${i}`}><button type="button" onClick={() => { stop(); setD(talk.choose(d, step.side, p)); }} className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-raised px-4 py-2 text-left text-ink"><span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">{i + 1}</span><span className="min-w-0 break-words">{p.label}</span></button></li>
      ))}</ul>}

      {!recap && step.kind !== "search" && <>
        {spoken && mic.supported && <div className="grid justify-items-center gap-3 text-center">
          <button type="button" onClick={mic.listening ? mic.finish : start} aria-label={mic.listening ? "J’ai fini de parler" : "Parler"} className={`grid size-20 place-items-center rounded-full text-deep ${mic.listening ? "bg-accent outline-4 outline-offset-4 outline-accent/40" : "bg-mint"}`}><Icon name="mic" className="size-9" /></button>
          <p className="min-h-6 break-words text-mist">{mic.interim || (mic.listening ? "Je vous écoute" : "Touchez pour parler")}</p>
        </div>}
        <form onSubmit={(e) => { e.preventDefault(); stop(); if (text.trim()) hear([text]); }} className="grid grid-cols-[1fr_auto] gap-2">
          <label htmlFor="reponse" className="sr-only">Votre réponse</label>
          <input ref={answer} id="reponse" value={text} onChange={(e) => setText(e.target.value)} onFocus={stop} maxLength={500} autoComplete="off" enterKeyHint="send" placeholder={step.kind === "start" ? "Demain 14h30, gare de Nantes à La Baule" : "Ou écrivez ici"} className="min-h-12 min-w-0 rounded-xl border border-line bg-raised px-3 text-base text-ink" />
          <button type="submit" className="min-h-12 rounded-xl border border-mist/40 px-4 font-semibold">OK</button>
        </form>
      </>}

      {known.length > 0 && <ul aria-label="Votre trajet" className="grid border-t border-mist/25">{known.map((r) => (
        <li key={r.slot} className="flex items-center justify-between gap-3 border-b border-mist/25 py-2">
          <p className="min-w-0"><span className="block text-sm text-mist">{r.label}</span><span className="block break-words font-medium first-letter:uppercase">{r.value}</span></p>
          <button type="button" onClick={() => { stop(); setD(talk.reopen(d, r.slot)); }} aria-label={`Changer : ${r.label}`} className="min-h-11 px-2 text-sm font-semibold underline underline-offset-4">Changer</button>
        </li>
      ))}</ul>}

      {recap && <div className="grid gap-3">
        {(d.options || d.back || d.weekly) && <p className="text-mist">{[d.options && "Vous choisirez les options, comme un siège enfant, à la dernière étape.", d.back && "Vous donnerez l’heure du retour juste après.", d.weekly && "Voici la première course. Avec un compte, vous pourrez ensuite la répéter chaque semaine depuis Mes réservations."].filter(Boolean).join(" ")}</p>}
        <button type="button" onClick={() => { const ride = { from: d.from!, to: d.to!, pickupAt: d.pickupAt, passengers: d.passengers!, luggage: d.luggage, back: d.back }; hush(); close(); onReady(ride); }} className="min-h-14 rounded-xl bg-mint px-5 text-lg font-semibold text-deep">{d.back ? "Donner l’heure du retour" : "Voir le prix"}</button>
      </div>}
      <p className="text-xs text-mist">{spoken && mic.supported ? "Votre voix est transcrite par le service de votre navigateur, par exemple Google ou Apple. Relais VTC reçoit seulement les adresses à chercher." : "Votre texte est lu sur votre appareil. Seules les adresses à chercher sont envoyées."}</p>
    </section>
  );
}
