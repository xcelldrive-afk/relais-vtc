"use client";

import { useActionState, useState } from "react";
import { btn } from "@/components/ui";
import { FormMessage, SubmitButton } from "@/components/form";
import { rescheduleAction } from "./reschedule-actions";

/** Changer l'heure de prise en charge (détenteur, avant le départ). Le prix ne change pas. */
export function Reschedule({ bookingId, current, offerOpen }: { bookingId: string; current: string; offerOpen: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(rescheduleAction.bind(null, bookingId), null);
  if (!open && !state) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={btn.secondary}>
        Changer l&apos;heure
      </button>
    );
  }
  return (
    <form action={action} className="grid gap-3 border-y border-hairline py-4 sm:col-span-2">
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Nouvelle heure de prise en charge</span>
        <input type="datetime-local" name="pickupAt" defaultValue={current} required
          className="min-h-11 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
      </label>
      <p className="text-xs text-muted">
        Le prix ne change pas. {offerOpen ? "Retire d'abord la proposition aux collègues." : "Si un collègue fait la course, il est prévenu."}
      </p>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer la nouvelle heure</SubmitButton>
    </form>
  );
}
