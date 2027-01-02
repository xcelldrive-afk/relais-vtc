import type { RoadTime } from "@/lib/road-times";
import { roadDuration, roadKm } from "@/lib/road-format";

/** Durées calculées par l'IGN, avec leur limite écrite à côté. */
export function RoadTimes({ rows, title = "Temps de route" }: { rows: RoadTime[]; title?: string }) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="route" className="grid gap-4">
      <h2 id="route" className="scroll-mt-24 text-2xl">{title}</h2>
      <ul className="divide-y divide-hairline border-y border-line">
        {rows.map((r) => (
          <li key={r.fromSlug + r.toSlug} className="flex items-baseline justify-between gap-6 py-4">
            <span className="min-w-0">{r.from}<span className="text-muted"> vers </span>{r.to}</span>
            <span className="shrink-0 text-right tabular-nums"><span className="block font-medium">{roadDuration(r.durationS)}</span><span className="block text-sm text-muted">{roadKm(r.distanceM)}</span></span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">Calcul de l’IGN, en voiture et hors circulation : ajoutez une marge aux heures de pointe.</p>
    </section>
  );
}
