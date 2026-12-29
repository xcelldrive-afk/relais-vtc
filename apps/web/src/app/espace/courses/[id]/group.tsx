"use client";

import { formatEuros, formatParis } from "@relais/shared";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { group, Row } from "@/components/ui";
import { STATUS_LABELS } from "@/lib/booking-labels";
import type { GroupRide } from "@/lib/bookings/groups";
import { shareGroupAction } from "./group-action";

const who = (r: GroupRide, kept: boolean) => (r.status === "cancelled" ? "annulé" : r.taker ? `pris par ${r.taker}` : r.offered ? "proposé au réseau" : r.status === "confirmed" ? (kept ? "confirmé" : "pas encore confié") : (STATUS_LABELS[r.status] ?? r.status).toLowerCase());

/** Les véhicules d'un groupe, et un seul bouton pour confier les autres. */
export function GroupPanel({ bookingId, rides, totalCents, toShare, zero }: { bookingId: string; rides: GroupRide[]; totalCents: number; toShare: number; zero: boolean }) {
  const [state, action] = useActionState(shareGroupAction, null);
  const legs = [rides.filter((r) => !r.isReturn), rides.filter((r) => r.isReturn)].filter((l) => l.length > 0), first = rides[0]!;
  const place = rides.find((r) => r.id === bookingId)?.position;
  return (
    <section aria-labelledby="groupe" className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="groupe" className="text-lg">Groupe de {first.people} personnes, {first.vehicles} véhicules</h2>
        <p className="font-medium tabular-nums">{formatEuros(totalCents)} en tout</p>
      </div>
      {legs.map((leg) => (
        <div key={String(leg[0]!.isReturn)} className="grid gap-2">
          {legs.length > 1 && <h3 className="text-sm font-medium text-muted">{leg[0]!.isReturn ? "Retour" : "Aller"}, {formatParis(leg[0]!.pickupAt)}</h3>}
          <nav aria-label={legs.length > 1 ? (leg[0]!.isReturn ? "Véhicules du retour" : "Véhicules de l’aller") : "Véhicules du groupe"} className={group}>
            {leg.map((r) => <Row key={r.id} href={`/espace/courses/${r.id}`} detail={`${r.passengers} personne${r.passengers > 1 ? "s" : ""}, ${who(r, r.position === place)}`}>Véhicule {r.position}{r.id === bookingId && ", cette fiche"}</Row>)}
          </nav>
        </div>
      ))}
      {toShare > 0 && (
        <form action={action} className="grid gap-3 rounded-2xl border border-line bg-raised p-5">
          <input type="hidden" name="bookingId" value={bookingId} />
          <h3 className="font-medium">Confier les autres véhicules</h3>
          <p className="text-sm text-muted">Tu gardes celui de cette fiche{legs.length > 1 && ", à l’aller et au retour"}. {toShare === 1 ? "L’autre course est proposée" : `Les ${toShare} autres courses sont proposées`} à tout le réseau, et chaque collègue prend un véhicule. Tu ne conduis pas ce jour-là ? Partage aussi celle-ci avec « Partager à un collègue ».</p>
          <label className="grid gap-1.5 text-sm font-medium text-muted">Ta commission sur ces courses
            <select name="commission" required defaultValue="" className="min-h-12 rounded-xl border border-line bg-raised px-3 text-base text-ink">
              <option value="" disabled>Choisis un taux</option>
              {zero && <option value="0">Sans commission</option>}
              {Array.from({ length: 16 }, (_, i) => i + 5).map((n) => <option key={n} value={n}>{n} %</option>)}
            </select>
          </label>
          <FormMessage state={state} />
          <SubmitButton pending="Envoi…">{toShare === 1 ? "Proposer l’autre course" : `Proposer les ${toShare} autres courses`}</SubmitButton>
        </form>
      )}
    </section>
  );
}
