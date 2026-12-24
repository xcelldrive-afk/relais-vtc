"use client";

import type { RideDraft } from "@relais/shared";
import { useState } from "react";

export type { MatchedClient } from "./pick-client";
import type { MatchedClient } from "./pick-client";

/** « Coller une demande » : texte, capture ou vocal → brouillon pré-rempli (rien n'est créé). */
export function PastePanel({ onDraft }: { onDraft: (draft: RideDraft, client: MatchedClient | null) => void }) {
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
      <p className="text-sm text-muted">Le texte et les captures sont analysés par Anthropic. Les vocaux sont transcrits par Mistral puis analysés par Anthropic. Ne transmets que les éléments utiles à la course.</p>
      <label htmlFor="paste" className="sr-only">
        Message du client
      </label>
      <textarea
        id="paste"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        maxLength={4000}
        placeholder="Colle ici le message du client (WhatsApp, SMS, e-mail)…"
        className="rounded-xl border border-line bg-sunken p-3 text-base outline-none focus:border-brand"
      />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => send("text", text)}
          className="min-h-11 rounded-xl bg-deep px-4 font-semibold text-surface disabled:opacity-50"
        >
          {busy ? "Lecture…" : "Lire le message"}
        </button>
        <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line px-4 font-semibold hover:bg-sunken">
          Ajouter une capture
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && send("image", e.target.files[0])} />
        </label>
        <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line px-4 font-semibold hover:bg-sunken">
          Ajouter un vocal
          <input type="file" accept="audio/*" className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && send("audio", e.target.files[0])} />
        </label>
      </div>
      {message && (
        <p role="status" className="rounded-xl bg-brand-soft px-3 py-2 text-sm">
          {message}
        </p>
      )}
      <p className="text-xs text-muted">Le prix vient de ta grille ; vérifie le brouillon avant d’enregistrer.</p>
    </section>
  );
}
