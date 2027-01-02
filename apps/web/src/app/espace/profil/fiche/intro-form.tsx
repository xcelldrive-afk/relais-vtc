"use client";

import { useActionState, useState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { submitIntroAction } from "./actions";

export function IntroForm({ text, min, max }: { text: string; min: number; max: number }) {
  const [state, action] = useActionState(submitIntroAction, null);
  const [value, setValue] = useState(text);
  const length = value.replace(/\s+/g, " ").trim().length;
  return (
    <form action={action} {...keepInput} className="grid gap-3">
      <label className="grid gap-1.5"><span className="text-sm font-medium text-muted">Ton texte</span>
        <textarea name="intro" rows={6} value={value} onChange={(e) => setValue(e.target.value)} maxLength={max + 100} aria-describedby="aide-texte"
          placeholder="Ton expérience, les trajets que tu connais bien, ta façon de travailler…" className="w-full rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" /></label>
      <p id="aide-texte" className="flex justify-between gap-4 text-sm text-muted"><span>{length > 0 && length < min ? `Encore ${min - length} caractères au moins.` : "Sans téléphone, e-mail ni adresse de site."}</span><span className={`shrink-0 tabular-nums ${length > max ? "font-semibold text-ink" : ""}`}>{length} / {max}</span></p>
      <FormMessage state={state} />
      <SubmitButton pending="Envoi…">{length === 0 && text ? "Retirer ma présentation" : "Envoyer pour relecture"}</SubmitButton>
    </form>
  );
}
