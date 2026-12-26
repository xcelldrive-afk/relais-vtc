"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { answerAsAdminAction } from "./actions";

export function AnswerForm({ bookingId, version }: { bookingId: string; version: number }) {
  const [state, action] = useActionState(answerAsAdminAction.bind(null, bookingId), null);
  return (
    <form action={action} className="grid gap-3 border-t border-hairline pt-4">
      <label className="grid gap-1.5">
        <span className="text-sm font-semibold text-muted">Réponse au client (le chauffeur la lit aussi)</span>
        <textarea key={version} name="message" rows={3} required minLength={2} maxLength={1000} className="w-full rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
      </label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="resolve" value="oui" className="size-5 accent-brand" />Fermer le dossier après cette réponse</label>
      <FormMessage state={state} />
      <SubmitButton pending="Envoi…">Envoyer la réponse</SubmitButton>
    </form>
  );
}
