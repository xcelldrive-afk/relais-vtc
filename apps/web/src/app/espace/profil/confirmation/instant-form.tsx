"use client";

import { useActionState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { group } from "@/components/ui";
import { saveInstantAction } from "./actions";

const LEADS: [string, string, string][] = [
  ["1", "1 heure avant", "Pour être disponible presque tout de suite"],
  ["3", "3 heures avant", "Conseillé : tu as le temps de t'organiser"],
  ["12", "12 heures avant", "Aucune surprise la nuit pour le matin"],
  ["24", "24 heures avant", "Seulement les réservations de la veille ou plus tôt"],
  ["off", "Jamais", "Tu réponds toi-même à chaque demande"],
];

export function InstantForm({ leadH }: { leadH: number | null }) {
  const [state, action] = useActionState(saveInstantAction, null);
  const current = leadH === null ? "off" : String(leadH);
  const rows = LEADS.some(([v]) => v === current) ? LEADS : [[current, `${current} heures avant`, "Ton réglage actuel"] as [string, string, string], ...LEADS];
  return (
    <form action={action} {...keepInput} className="grid gap-5">
      <fieldset>
        <legend className="mb-3 font-medium">Confirmer tout seul si le départ est au moins</legend>
        <div className={group}>
          {rows.map(([value, label, detail]) => (
            <label key={value} className="flex min-h-16 cursor-pointer items-center gap-4 px-4 py-2.5 hover:bg-sunken">
              <input type="radio" name="lead" value={value} defaultChecked={value === current} className="size-5 accent-brand" />
              <span className="min-w-0"><span className="block font-medium">{label}</span><span className="block text-sm text-muted">{detail}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}
