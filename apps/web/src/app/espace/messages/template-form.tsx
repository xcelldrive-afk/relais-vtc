"use client";

import { renderMessage, type MessageLang, type MessageStep } from "@relais/shared";
import { useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { resetTemplateAction, saveTemplateAction } from "./actions";

// Exemple fictif pour l'aperçu, jamais envoyé.
const SAMPLE = {
  civility: "Mme" as const, lastName: "Durand", pickupAddress: "la gare de Nantes, sortie Sud",
  pickupAt: new Date("2026-12-12T13:30:00Z"), etaAt: new Date("2026-12-12T13:25:00Z"), vehicleLabel: "Peugeot 508 noire",
  trackingUrl: "https://exemple.fr/suivi/…", invoiceUrl: "https://exemple.fr/facture/…", delayMin: 10, welcomeSign: true,
};

export function TemplateForm({ lang, step, label, custom }: { lang: MessageLang; step: MessageStep; label: string; custom: string | null }) {
  const [state, action] = useActionState(saveTemplateAction.bind(null, lang, step), null);
  const [text, setText] = useState(custom ?? "");
  const preview = renderMessage(step, lang, SAMPLE, text.trim() ? { [step]: text } : undefined);
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{label}</h2>
        <span className="rounded-lg bg-sunken px-2 py-1 text-xs">{custom ? "Personnalisé" : "Texte par défaut"}</span>
      </div>
      <form action={action} className="flex flex-col gap-2">
        <label className="sr-only" htmlFor={`m-${lang}-${step}`}>{label}</label>
        <textarea id={`m-${lang}-${step}`} name="body" rows={3} maxLength={600} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Laisse vide pour garder le texte par défaut"
          className="rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
        <p className="rounded-xl bg-brand-soft p-3 text-sm"><span className="font-semibold">Aperçu : </span>{preview}</p>
        <FormMessage state={state} />
        <div className="flex flex-wrap gap-2">
          <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
        </div>
      </form>
      {custom && (
        <form action={resetTemplateAction.bind(null, lang, step)}>
          <button type="submit" onClick={() => setText("")} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">
            Revenir au texte par défaut
          </button>
        </form>
      )}
    </section>
  );
}
