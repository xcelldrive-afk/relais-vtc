"use client";

import { useActionState } from "react";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import { acceptFreeQuoteAction } from "./actions";

export function AcceptQuote({ token, total }: { token: string; total: string }) {
  const [state, action] = useActionState(acceptFreeQuoteAction.bind(null, token), null);
  return (
    <form action={action} {...keepInput} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-5">
      <h2 className="text-xl">Accepter ce devis</h2>
      <Field label="Votre prénom et votre nom" name="name" autoComplete="name" required minLength={2} maxLength={120} />
      <FormMessage state={state} />
      <SubmitButton pending="Un instant…">Accepter pour {total}</SubmitButton>
      <p className="text-sm text-muted">Votre nom, la date et l’heure sont inscrits sur le devis. Aucun paiement n’est demandé ici.</p>
    </form>
  );
}
