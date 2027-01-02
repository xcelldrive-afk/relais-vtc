"use client";

import { MAX_GROUP } from "@relais/shared";
import { useId, useState } from "react";
import { groupError, MAX_VEHICLES, minVehicles, spread, type GroupInput } from "@/lib/bookings/group-split";

export type GroupChoice = GroupInput;
/** Le moins de véhicules possible ; le chauffeur peut en ajouter. */
export const newGroup = (people: number, luggage: number, vehicle: string): GroupChoice => ({ people, luggage, vehicles: Math.min(MAX_VEHICLES, minVehicles(people, vehicle)) });

const list = (n: number[]) => (n.length < 2 ? `${n[0]}` : `${n.slice(0, -1).join(", ")} et ${n[n.length - 1]}`);
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 3);

/** Un groupe : combien de personnes, combien de véhicules, et qui monte où. */
export function GroupField({ value, vehicle, warn, onChange }: { value: GroupChoice; vehicle: string; warn: boolean; onChange: (g: GroupChoice | null) => void }) {
  const id = useId(), least = Math.min(MAX_VEHICLES, minVehicles(value.people, vehicle)), bad = groupError(value, vehicle);
  // Le champ garde ce qui est tapé, même vide : le nombre ne saute pas pendant la saisie.
  const [people, setPeople] = useState(String(value.people)), [bags, setBags] = useState(String(value.luggage));
  const type = vehicle === "van" ? "vans" : "berlines", most = Math.max(least, Math.min(MAX_VEHICLES, value.people));
  const box = (on: boolean) => `min-h-12 w-full min-w-0 rounded-xl border bg-raised px-3 text-base text-ink tabular-nums ${on ? "border-accent" : "border-line"}`;
  return (
    <fieldset className="grid min-w-0 gap-3 rounded-xl bg-sunken p-3">
      <legend className="float-left font-medium">Groupe, plusieurs véhicules</legend>
      <div className="clear-both grid grid-cols-2 gap-3">
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-muted">Personnes en tout
          <input inputMode="numeric" value={people} aria-invalid={bad === "people" || undefined} aria-describedby={`${id}-aide`} onChange={(e) => { const s = digits(e.target.value), n = Number(s); setPeople(s); onChange({ ...newGroup(n, value.luggage, vehicle), vehicles: Math.min(MAX_VEHICLES, minVehicles(n, vehicle)) }); }} className={box(warn || bad === "people")} />
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-muted">Bagages en tout
          <input inputMode="numeric" value={bags} aria-invalid={bad === "luggage" || undefined} aria-describedby={`${id}-aide`} onChange={(e) => { const s = digits(e.target.value); setBags(s); onChange({ ...value, luggage: Number(s) }); }} className={box(bad === "luggage")} />
        </label>
      </div>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium text-muted">Nombre de véhicules
        <select value={value.vehicles} onChange={(e) => onChange({ ...value, vehicles: Number(e.target.value) })} className={box(bad === "vehicles")}>
          {Array.from({ length: most - least + 1 }, (_, i) => least + i).map((n) => <option key={n} value={n}>{n} {type}</option>)}
        </select>
      </label>
      <p id={`${id}-aide`} role="status" className="text-sm">
        {bad === "people" ? `Indique de 2 à ${MAX_GROUP} personnes.` : bad === "vehicles" ? `Trop de monde pour ${MAX_VEHICLES} ${type}. Choisis des vans ou fais deux demandes.` : bad === "luggage" ? "Trop de bagages : 12 au plus par véhicule. Ajoute un véhicule." : `${value.vehicles} ${type}, avec ${list(spread(value.people, value.vehicles))} personnes.`}
      </p>
      <p className="text-sm text-muted">Une course par véhicule. Tu en gardes une et tu proposes les autres à tes collègues.</p>
      <button type="button" onClick={() => onChange(null)} className="-my-2 min-h-11 justify-self-start text-sm font-medium text-brand underline underline-offset-4">Revenir à un seul véhicule</button>
    </fieldset>
  );
}
