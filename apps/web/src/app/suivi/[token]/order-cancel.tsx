"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { cancelOrderAction } from "./order-actions";

export function CancelOrderForm({ token }: { token: string }) {
  const [state, action] = useActionState(cancelOrderAction.bind(null, token), null);
  return (
    <details className="rounded-2xl border border-line px-5">
      <summary className="min-h-14 cursor-pointer content-center font-medium text-muted">Annuler la course</summary>
      <form action={action} className="grid gap-3 pb-5">
        <p className="text-sm text-muted">Annulation gratuite en ligne jusqu’à 2 heures avant la prise en charge.</p>
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="confirm" value="oui" className="size-5 accent-brand" />Je confirme l’annulation de cette course.</label>
        <FormMessage state={state} />
        <SubmitButton pending="Annulation…">Annuler la course</SubmitButton>
      </form>
    </details>
  );
}
