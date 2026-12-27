"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { contactedAction, deleteProspectAction, updateProspectAction } from "../actions";
import { ProspectFields, type ProspectDefaults } from "../prospect-fields";

export function ContactedButton({ id, label }: { id: string; label: string }) {
  const [state, action] = useActionState(contactedAction.bind(null, id), null);
  return (
    <form action={action} className="flex flex-col gap-2">
      <SubmitButton pending="Enregistrement…">{label}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function EditProspect({ id, d }: { id: string; d: ProspectDefaults }) {
  const [state, action] = useActionState(updateProspectAction.bind(null, id), null);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 className="font-semibold">Fiche</h2>
      <ProspectFields d={d} withStatus />
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}

export function DeleteProspect({ id }: { id: string }) {
  return (
    <form action={deleteProspectAction.bind(null, id)} onSubmit={(e) => { if (!confirm("Supprimer ce prospect ?")) e.preventDefault(); }}>
      <button type="submit" className="min-h-11 w-full rounded-xl border border-line px-4 text-sm font-semibold">
        Supprimer ce prospect
      </button>
    </form>
  );
}
