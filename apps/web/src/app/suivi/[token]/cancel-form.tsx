"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { cancelRideAction } from "./actions";

export function CancelForm({ token }: { token: string }) {
  const [state, action] = useActionState(cancelRideAction.bind(null, token), null);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line p-4">
      <h2 className="font-display text-lg font-bold">Annuler la course</h2>
      <p className="text-sm text-muted">Annulation gratuite en ligne jusqu&apos;à 2 heures avant la prise en charge. Le chauffeur est prévenu tout de suite.</p>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" name="confirm" value="oui" className="h-5 w-5 accent-brand" />
        Je confirme l&apos;annulation de cette course.
      </label>
      <FormMessage state={state} />
      <SubmitButton pending="Annulation…">Annuler la course</SubmitButton>
    </form>
  );
}
