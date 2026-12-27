"use client";

import { useActionState, useState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { withdrawAction } from "./withdraw-actions";

/** « Je ne peux plus faire cette course » : le collègue rend la course au détenteur, qui est prévenu. */
export function Withdraw({ bookingId, late }: { bookingId: string; late: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(withdrawAction.bind(null, bookingId), null);
  if (!open && !state) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-xl border border-line bg-raised px-4 text-sm font-semibold">
        Je ne peux plus faire cette course
      </button>
    );
  }
  return (
    <form action={action} {...keepInput} className="flex flex-col gap-3 rounded-2xl bg-accent-soft p-4">
      <p className="font-semibold">Rendre la course à ton collègue</p>
      <p className="text-sm">
        Il est prévenu tout de suite et la refait ou la repartage.
        {late && " La course est dans moins de 24 h : le désistement compte comme tardif dans ta fiabilité. Appelle-le aussi."}
      </p>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">Motif (facultatif)</span>
        <input name="reason" maxLength={200} autoComplete="off"
          className="min-h-11 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand" />
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="confirm" value="oui" className="h-5 w-5" />
        <span>Je confirme que je ne ferai pas cette course</span>
      </label>
      <FormMessage state={state} />
      <SubmitButton pending="Envoi…">Rendre la course</SubmitButton>
    </form>
  );
}
