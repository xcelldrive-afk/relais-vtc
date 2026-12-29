import Link from "next/link";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import type { GroupVehicle } from "@/lib/round-trip";
import { Chevron } from "./icons";
import { group } from "./ui";

/** Côté client : chaque véhicule du groupe a son propre suivi. */
export function GroupVehicles({ vehicles }: { vehicles: GroupVehicle[] }) {
  const legs = [vehicles.filter((v) => !v.isReturn), vehicles.filter((v) => v.isReturn)].filter((l) => l.length > 0);
  return (
    <section aria-labelledby="vehicules" className="grid gap-3">
      <h2 id="vehicules" className="text-lg">Les véhicules de votre groupe</h2>
      {legs.map((leg) => (
        <div key={String(leg[0]!.isReturn)} className="grid gap-2">
          {legs.length > 1 && <h3 className="text-sm text-muted">{leg[0]!.isReturn ? "Retour" : "Aller"}, {dayLabel(leg[0]!.pickupAt)} à {timeLabel(leg[0]!.pickupAt)}</h3>}
          <ul className={group}>
            {leg.map((v) => <li key={v.token}>{v.here
              ? <p aria-current="page" className="flex min-h-14 items-center px-5 py-3"><span><span className="block font-medium">Véhicule {v.position}, cette page</span><span className="block text-sm text-muted first-letter:uppercase">{v.state}</span></span></p>
              : <Link href={`/suivi/${v.token}`} prefetch={false} className="flex min-h-14 items-center justify-between gap-3 px-5 py-3 hover:bg-sunken"><span><span className="block font-medium">Véhicule {v.position}</span><span className="block text-sm text-muted first-letter:uppercase">{v.state}</span></span><Chevron /></Link>}</li>)}
          </ul>
        </div>
      ))}
    </section>
  );
}
