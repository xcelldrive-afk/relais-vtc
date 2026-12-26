import Link from "next/link";
import { btn, RouteLine } from "@/components/ui";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import type { LeftOpen } from "@/lib/rides/left-open";

/** Course oubliée : tant qu'elle reste ouverte, elle passe devant les suivantes et sa facture n'existe pas. */
export function LeftOpenRides({ rides }: { rides: LeftOpen[] }) {
  if (rides.length === 0) return null;
  return (
    <section aria-labelledby="a-terminer" className="grid gap-4 rounded-2xl bg-accent-soft p-5">
      <div>
        <h2 id="a-terminer" className="text-xl">{rides.length > 1 ? `${rides.length} courses à terminer` : "Course à terminer"}</h2>
        <p className="mt-1 text-sm">Le client a été déposé ? Termine pour créer la facture et passer à la suivante.</p>
      </div>
      {rides.map((r) => (
        <div key={r.id} className="grid gap-3 rounded-xl bg-raised p-4">
          <p className="text-sm text-muted">Client à bord depuis {timeLabel(r.boardedAt)}, <span className="lowercase">{dayLabel(r.boardedAt)}</span></p>
          <RouteLine from={r.pickup} to={r.dropoff} />
          <Link href={`/espace/courses/${r.id}`} className={btn.primary}>Ouvrir pour terminer</Link>
        </div>
      ))}
    </section>
  );
}
