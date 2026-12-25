"use client";

import { useActionState } from "react";
import { group } from "@/components/ui";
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
      <fieldset>
        <legend className="mb-3 font-medium">Zones dans lesquelles tu prends des passagers</legend>
        <div className={group}>
        {zones.map(([id, name]) => (
          <label key={id} className="flex min-h-14 cursor-pointer items-center gap-3 px-4 hover:bg-sunken">
            <input type="checkbox" name="zones" value={id} defaultChecked={selected.includes(id)} className="size-5" />
            <span>{name} et ses environs</span>
          </label>
        ))}
        </div>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer mes zones</SubmitButton>
    </form>
  );
}
