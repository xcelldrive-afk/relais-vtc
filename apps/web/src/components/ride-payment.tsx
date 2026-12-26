"use client";

import { useActionState } from "react";
import { ridePaymentAction } from "@/app/espace/documents/reglements/actions";
import { FormMessage } from "@/components/form";
import { btn } from "@/components/ui";
import { PAYMENT_METHODS } from "@/lib/rides/payment-methods";

const chip = "relais-action min-h-12 rounded-xl border border-line bg-raised px-4 font-semibold hover:bg-sunken disabled:opacity-60";

/** Une réponse d'un geste ; la date se corrige si le règlement date d'un autre jour. */
export function RidePaymentChoice({ bookingId, today, waiting = false }: { bookingId: string; today: string; waiting?: boolean }) {
  const [state, action, pending] = useActionState(ridePaymentAction.bind(null, bookingId), null);
  return (
    <form action={action} className="grid gap-3">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {Object.entries(PAYMENT_METHODS).map(([value, label]) => <button key={value} type="submit" name="method" value={value} disabled={pending} className={chip}>{label}</button>)}
        {!waiting && <button type="submit" name="method" value="attente" disabled={pending} className={`${chip} text-muted`}>Pas encore</button>}
      </div>
      <details className="text-sm">
        <summary className="min-h-11 w-fit cursor-pointer content-center font-medium text-muted">Réglé un autre jour</summary>
        <label className="grid gap-1.5 pb-1"><span className="text-muted">Date du règlement</span>
          <input type="date" name="on" defaultValue={today} max={today} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base" /></label>
      </details>
      <FormMessage state={state} />
    </form>
  );
}

export function RidePaymentUndo({ bookingId }: { bookingId: string }) {
  const [state, action, pending] = useActionState(ridePaymentAction.bind(null, bookingId), null);
  return <form action={action}><button type="submit" name="method" value="attente" disabled={pending} className={btn.quiet}>Finalement pas réglé</button><FormMessage state={state} /></form>;
}
