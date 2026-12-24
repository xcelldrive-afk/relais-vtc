"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { addAbsenceAction, removeAbsenceAction } from "./absence-actions";

type Item = { id: string; firstDay: string; lastDay: string; label: string | null };
const day = (d: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "long" }).format(new Date(`${d}T12:00:00Z`));
const input = "min-h-11 w-full rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft";

/** Congés et indisponibilités : la page de réservation refuse les demandes sur ces jours. */
export function AbsencesPanel({ items, today }: { items: Item[]; today: string }) {
  const [state, action] = useActionState(addAbsenceAction, null);
  return (
    <section aria-labelledby="absences" className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 id="absences" className="font-display text-lg font-bold">Mes absences</h2>
      <p className="text-sm text-muted">Congés, repos, véhicule au garage : ta page de réservation refuse les demandes sur ces jours. Tu peux toujours créer une course toi-même.</p>
      {items.length > 0 && (
        <ul className="flex flex-col gap-2">
          {items.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-sunken p-3">
              <span>
                <span className="font-semibold">{a.firstDay === a.lastDay ? day(a.firstDay) : `Du ${day(a.firstDay)} au ${day(a.lastDay)}`}</span>
                {a.label && <span className="block text-sm text-muted">{a.label}</span>}
              </span>
              <form action={removeAbsenceAction.bind(null, a.id)}>
                <button type="submit" className="min-h-11 rounded-xl border border-line bg-raised px-3 text-sm font-semibold">Retirer</button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form action={action} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Premier jour</span>
            <input type="date" name="start" min={today} required className={input} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Dernier jour</span>
            <input type="date" name="end" min={today} className={input} />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Motif (pour toi seulement, facultatif)</span>
          <input name="label" maxLength={80} placeholder="Congés" className={input} />
        </label>
        <FormMessage state={state} />
        <SubmitButton pending="Enregistrement…">Ajouter une absence</SubmitButton>
      </form>
    </section>
  );
}
