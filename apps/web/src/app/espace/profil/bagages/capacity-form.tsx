"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { saveLuggageCapacity } from "./actions";

export function CapacityForm({ id, label, seats, capacity }: { id: string; label: string; seats: number; capacity: number | null }) {
  const [state, action] = useActionState(saveLuggageCapacity, null);
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
      <input type="hidden" name="vehicle" value={id} />
      <h2 className="font-display text-xl font-bold">{label}</h2>
      <p className="text-sm text-muted">{seats} place(s) passager déclarée(s)</p>
      <label className="grid w-fit gap-1">
        Nombre de valises standard
        <input type="number" inputMode="numeric" name="capacity" min={0} max={12} step={1} defaultValue={capacity ?? ""}
          className="min-h-11 w-28 rounded-xl border border-line bg-raised px-3" />
      </label>
      <p className="text-xs text-muted">Vide : capacité inconnue. Zéro : aucun bagage.</p>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer pour ce véhicule</SubmitButton>
    </form>
  );
}
