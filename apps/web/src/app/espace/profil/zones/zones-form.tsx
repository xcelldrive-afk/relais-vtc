"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { savePickupZones } from "./actions";

const zones = [
  ["nantes", "Nantes"],
  ["brest", "Brest"],
  ["tours", "Tours"],
] as const;

export function ZonesForm({ selected }: { selected: string[] }) {
  const [state, action] = useActionState(savePickupZones, null);
  return (
    <form action={action} className="grid gap-4">
      <fieldset className="grid gap-2 rounded-2xl border border-line bg-raised p-4">
        <legend className="px-1 font-semibold">Zones dans lesquelles tu prends des passagers</legend>
        {zones.map(([id, name]) => (
          <label key={id} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="zones" value={id} defaultChecked={selected.includes(id)} className="size-5" />
            <span>{name} et ses environs</span>
          </label>
        ))}
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer mes zones</SubmitButton>
    </form>
  );
}
