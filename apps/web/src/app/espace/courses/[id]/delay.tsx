"use client";

import { useActionState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { reportDelayAction } from "./delay-actions";

/** Vol ou train en retard : la nouvelle arrivée décale le moment où « client absent » devient possible. */
export function ClientDelay({ bookingId, suggested }: { bookingId: string; suggested: string }) {
  const [state, action] = useActionState(reportDelayAction.bind(null, bookingId), null);
  return (
    <details className="rounded-xl border border-line p-3" open={!!state || undefined}>
      <summary className="min-h-11 cursor-pointer content-center font-medium text-muted">Le client est en retard</summary>
      <form action={action} {...keepInput} className="mt-2 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Nouvelle arrivée du client</span>
          <input type="datetime-local" name="until" defaultValue={suggested} required className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand" />
        </label>
        <p className="text-sm text-muted">Le prix et l&apos;heure du rendez-vous ne changent pas. L&apos;attente repart de cette arrivée.</p>
        <FormMessage state={state} />
        <SubmitButton pending="Enregistrement…">Enregistrer le retard</SubmitButton>
      </form>
    </details>
  );
}
