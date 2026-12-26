"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { addWindow, removeWindow } from "./actions";

export function AddWindowForm() {
  const [state, action] = useActionState(addWindow, null);
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">
          <span className="font-semibold">Début</span>
          <input type="datetime-local" name="startsAt" required className="min-h-11 min-w-0 rounded-xl border border-line bg-raised px-3" />
        </label>
        <label className="grid gap-1">
          <span className="font-semibold">Fin</span>
          <input type="datetime-local" name="endsAt" required className="min-h-11 min-w-0 rounded-xl border border-line bg-raised px-3" />
        </label>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Ajouter ce créneau</SubmitButton>
    </form>
  );
}

export function RemoveWindowForm({ id, label }: { id: string; label: string }) {
  const [state, action] = useActionState(removeWindow, null);
  return (
    <form action={action} className="grid gap-1">
      <input type="hidden" name="window" value={id} />
      <button type="submit" className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold" aria-label={`Retirer le créneau ${label}`}>Retirer</button>
      <FormMessage state={state} />
    </form>
  );
}
