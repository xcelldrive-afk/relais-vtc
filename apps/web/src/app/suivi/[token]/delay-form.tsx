"use client";

import { useActionState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { reportDelayAction } from "./actions";

export function DelayForm({ token, suggested }: { token: string; suggested: string }) {
  const [state, action] = useActionState(reportDelayAction.bind(null, token), null);
  return (
    <details className="rounded-2xl border border-line bg-raised p-4" open={!!state || undefined}>
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Mon vol ou mon train a du retard</summary>
      <form action={action} {...keepInput} className="mt-3 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Nouvelle heure d&apos;arrivée (heure de Paris)</span>
          <input type="datetime-local" name="until" defaultValue={suggested} required className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand" />
        </label>
        <p className="text-sm text-muted">Votre chauffeur est prévenu tout de suite et son temps d&apos;attente repart de cette heure. Pour un retard de plus de 6 heures, appelez-le.</p>
        <FormMessage state={state} />
        <SubmitButton pending="Envoi…">Prévenir mon chauffeur</SubmitButton>
      </form>
    </details>
  );
}
