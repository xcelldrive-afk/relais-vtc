"use client";

import type { RideDraft } from "@relais/shared";
import { useState } from "react";

export type { MatchedClient } from "./pick-client";
import type { MatchedClient } from "./pick-client";
import { btn } from "@/components/ui";

/** Service qui lit la demande. Mistral, en secours, ne lit pas les captures. */
export type IntakeReader = "anthropic" | "mistral";

/** « Coller une demande » : texte, capture ou vocal → brouillon pré-rempli (rien n'est créé). */
export function PastePanel({ onDraft, reader = "anthropic" }: { onDraft: (draft: RideDraft, client: MatchedClient | null) => void; reader?: IntakeReader }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function send(field: "text" | "image" | "audio", value: string | File) {
    setBusy(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.set(field, value);
      const res = await fetch("/api/demandes/analyser", { method: "POST", body });
      const data = (await res.json()) as { draft?: RideDraft; client?: MatchedClient | null; erreur?: string };
      if (!res.ok || !data.draft) {
        setMessage(data.erreur ?? "Lecture automatique indisponible. Remplis la course à la main.");
      } else if (!data.draft.isRideRequest) {
        setMessage("Ce message ne ressemble pas à une demande de course. Remplis la course à la main.");
      } else {
        onDraft(data.draft, data.client ?? null);
        setMessage("Course pré-remplie. Vérifie les champs marqués « À vérifier ».");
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
        <label className={btn.secondary + " cursor-pointer focus-within:outline-3 focus-within:outline-brand"}>
          Un vocal
          <input type="file" accept="audio/*" className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && send("audio", e.target.files[0])} />
        </label>
      </div>
      {message && (
        <p role="status" className="rounded-xl bg-brand-soft px-3 py-2 text-sm">
          {message}
        </p>
      )}
      <p className="text-xs text-muted">
        {reader === "mistral"
          ? "Texte et vocaux lus par l’IA de Mistral."
          : "Texte et captures lus par l’IA d’Anthropic. Vocaux transcrits par Mistral, puis lus par Anthropic."}{" "}
        N’envoie que ce qui sert à la course.
      </p>
    </section>
  );
}
