"use client";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { addClientAction } from "./actions";

export function CreateClientForm({ requestId }: { requestId: string }) {
  const [state, action] = useActionState(addClientAction.bind(null, requestId), null);
  return (
    <form action={action} className="grid gap-4 rounded-3xl border border-line bg-raised p-5">
      <Field label="Nom du client" name="fullName" required autoComplete="off" maxLength={120} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Téléphone (facultatif)" name="phone" type="tel" autoComplete="off" />
        <Field label="E-mail (facultatif)" name="email" type="email" autoComplete="off" maxLength={200} />
      </div>
      <Field label="Société (facultatif)" name="company" maxLength={120} />
      <div className="grid gap-1">
        <label htmlFor="client-notes" className="text-sm font-semibold text-muted">Notes professionnelles (facultatif)</label>
        <textarea id="client-notes" name="notes" rows={3} maxLength={1000} aria-describedby="client-notes-hint" className="rounded-xl border border-line bg-surface px-3 py-2 text-base" />
        <p id="client-notes-hint" className="text-xs text-muted">Ne saisis pas de données de santé ou d&apos;informations sensibles.</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Création…">Ajouter à mes clients</SubmitButton>
    </form>
  );
}
