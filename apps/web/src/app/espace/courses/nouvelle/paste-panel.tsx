"use client";

import type { RideDraft } from "@relais/shared";
import { useState } from "react";

export type { MatchedClient } from "./pick-client";
import type { MatchedClient } from "./pick-client";
import { btn } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useSpeech } from "@/lib/voice/speech";

/** Qui lit la demande. Mistral ne lit pas les captures ; le lecteur intégré ne lit que du texte et n'envoie rien à l'extérieur. */
export type IntakeReader = "anthropic" | "mistral" | "local";
const READERS: Record<IntakeReader, string> = {
  anthropic: "Texte et captures lus par l’IA d’Anthropic. Vocaux transcrits par Mistral, puis lus par Anthropic. N’envoie que ce qui sert à la course.",
  mistral: "Texte et vocaux lus par l’IA de Mistral. N’envoie que ce qui sert à la course.",
  local: "Message lu par Relais VTC, sans IA extérieure. Pour dicter, utilise le micro de ton clavier.",
};

/** Ce qui manque est dit tout de suite : le chauffeur sait quoi demander au client. */
export function done(d: RideDraft): string {
  const missing = [!d.pickupAddress && "le départ", !d.dropoffAddress && "l’arrivée", !d.pickupAt && "l’heure"].filter((x): x is string => !!x);
  if (missing.length === 0) return "Course pré-remplie. Vérifie les champs marqués « À vérifier ».";
  const list = missing.length === 1 ? missing[0]! : `${missing.slice(0, -1).join(", ")} et ${missing.at(-1)}`;
  return `Course pré-remplie, il manque ${list}. Vérifie aussi les champs marqués « À vérifier ».`;
}

/** Le texte original sert uniquement à l’indice local du formulaire appelant. Aucun extrait de capture/vocal ou ancien texte. */
export function originalIntakeText(field:"text"|"image"|"audio",value:unknown):string|undefined {
  return field==="text"&&typeof value==="string"&&value.length<=4000?value:undefined;
}

/** « Coller une demande » : texte, capture ou vocal → brouillon pré-rempli (rien n'est créé). */
export function PastePanel({ onDraft, reader = "anthropic" }: { onDraft: (draft: RideDraft, client: MatchedClient | null, sourceText?: string) => void; reader?: IntakeReader }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const mic = useSpeech(([said]) => setText((t) => `${t.trim()} ${said}`.trim().slice(0, 4000)));

  async function send(field: "text" | "image" | "audio", value: string | File) {
    setBusy(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.set(field, value);
      const res = await fetch("/api/demandes/analyser", { method: "POST", body });
      const data = (await res.json()) as { draft?: RideDraft; client?: MatchedClient | null; simple?: boolean; erreur?: string };
      if (!res.ok || !data.draft) {
        setMessage(data.erreur ?? "Lecture automatique indisponible. Remplis la course à la main.");
      } else if (!data.draft.isRideRequest) {
        setMessage("Ce message ne ressemble pas à une demande de course. Remplis la course à la main.");
      } else {
        onDraft(data.draft, data.client ?? null, originalIntakeText(field,value));
        setMessage(done(data.draft));
      }
    } catch {
      setMessage("Lecture automatique indisponible. Remplis la course à la main.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="coller-demande" className="flex scroll-mt-5 flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 className="font-display text-lg font-bold">Coller une demande</h2>
      <p className="text-sm text-muted">Les champs se remplissent seuls, tu vérifies avant d’enregistrer.</p>
      <label htmlFor="paste" className="sr-only">
        Message du client
      </label>
      <textarea
        id="paste"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={4000}
        placeholder="Colle ici le message du client (WhatsApp, SMS, e-mail)…"
        className="rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand"
      />
      {mic.supported && <div className="grid gap-1">
        <button type="button" disabled={busy} aria-pressed={mic.listening} onClick={mic.listening ? mic.finish : mic.start} className={btn.secondary}><Icon name="mic" />{mic.listening ? "J’ai fini de dicter" : "Dicter la course"}</button>
        <p role="status" className="min-h-5 break-words text-sm text-muted">{mic.listening ? mic.interim || "Je t’écoute" : mic.error === "refused" ? "Micro indisponible ici. Utilise le micro de ton clavier." : mic.error ? "Rien entendu. Réessaie." : "Ta voix est transcrite par ton navigateur (Google ou Apple)."}</p>
      </div>}
      <div className="flex flex-wrap gap-2 *:min-w-[calc(50%-0.25rem)] *:flex-1 sm:*:min-w-0">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => send("text", text)}
          className={btn.primary + " max-sm:basis-full"}
        >
          {busy ? "Lecture…" : "Lire le message"}
        </button>
        {reader === "anthropic" && <label className={btn.secondary + " cursor-pointer focus-within:outline-3 focus-within:outline-brand"}>
          Une capture
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && send("image", e.target.files[0])} />
        </label>}
        {reader !== "local" && <label className={btn.secondary + " cursor-pointer focus-within:outline-3 focus-within:outline-brand"}>
          Un vocal
          <input type="file" accept="audio/*" className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && send("audio", e.target.files[0])} />
        </label>}
      </div>
      {message && (
        <p role="status" className="rounded-xl bg-brand-soft px-3 py-2 text-sm">
          {message}
        </p>
      )}
      <p className="text-xs text-muted">
        {READERS[reader]}
      </p>
    </section>
  );
}
