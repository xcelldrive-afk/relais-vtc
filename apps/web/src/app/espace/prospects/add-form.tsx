"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { addProspectAction } from "./actions";
import { ProspectFields } from "./prospect-fields";

export function AddProspect() {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(addProspectAction, null);
  if (!open && !state)
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-12 rounded-xl bg-brand px-4 font-bold text-brand-ink">
        Ajouter un prospect
      </button>
    );
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 className="font-semibold">Nouveau prospect</h2>
      <ProspectFields />
      <p className="text-xs text-muted">Contacts professionnels seulement. Tu peux supprimer un prospect à tout moment, et tu dois le faire s&apos;il te le demande.</p>
      <FormMessage state={state} />
      <SubmitButton pending="Ajout…">Ajouter</SubmitButton>
    </form>
  );
}
