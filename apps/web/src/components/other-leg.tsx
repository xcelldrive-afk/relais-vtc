import Link from "next/link";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import type { OtherLeg } from "@/lib/round-trip";
import { Chevron } from "./icons";

/** « Votre retour, lundi 5 janvier à 18:00 » : l'autre moitié d'un aller-retour, avec son propre suivi. */
export function OtherLegLink({ leg }: { leg: OtherLeg }) {
  return (
    <Link href={`/suivi/${leg.token}`} prefetch={false} className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-line bg-raised px-5 py-3 hover:bg-sunken">
      <span className="min-w-0"><span className="block font-medium">{leg.isReturn ? "Votre retour" : "Votre aller"}, {leg.state}</span><span className="block text-sm text-muted first-letter:uppercase">{dayLabel(leg.pickupAt)} à {timeLabel(leg.pickupAt)}</span></span><Chevron />
    </Link>
  );
}
