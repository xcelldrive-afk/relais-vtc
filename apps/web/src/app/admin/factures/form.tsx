"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { setLiveAction } from "./actions";

export function LiveForm({ live }: { live: boolean }) {
  const [state, action] = useActionState(setLiveAction, null);
  return <form action={action} className="grid gap-4">
    <input type="hidden" name="live" value={live ? "non" : "oui"} />
    {!live && <label className="flex min-h-12 items-start gap-3 py-2"><input type="checkbox" name="checked" value="oui" required className="mt-1 size-5 shrink-0 accent-brand" />Mon comptable a validé un exemple de facture et les taux de TVA.</label>}
    <FormMessage state={state} />
    <SubmitButton pending="Enregistrement…">{live ? "Revenir aux documents d’essai" : "Passer aux vraies factures"}</SubmitButton>
  </form>;
}
