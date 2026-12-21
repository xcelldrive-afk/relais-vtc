import { formatEuros, formatParis, OPTION_LABELS, type OptionKind } from "@relais/shared";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { checkOfferAgenda } from "@/lib/dispatch/offer-agenda";
import { isDriverPilot } from "@/lib/pilot-config";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { SHARE_MESSAGES } from "@/lib/share-messages";
import { listMyOffers } from "@/lib/sharing/shares";
import { AcceptButton } from "./accept-button";

export const metadata: Metadata = { title: "Courses proposées" };

const time = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }).format(d);

async function Offers() {
  await connection();
  const driverId = await driverIdOrRedirect();
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT status FROM app.drivers WHERE id = ${driverId}`]);
  if ((rows as { status: string }[])[0]?.status !== "verified") return <p className="rounded-2xl bg-accent-soft p-4">{SHARE_MESSAGES.not_verified}</p>;
  const offers = await listMyOffers(driverId);
  if (offers.length === 0) return <p className="rounded-2xl bg-raised p-5 text-muted">Aucune course proposée pour l&apos;instant.</p>;
  const agenda = isDriverPilot(process.env) ? await checkOfferAgenda(driverId, offers) : null;
  return (
    <ul className="flex flex-col gap-3">
      {offers.map((o) => {
        const options = Object.entries(o.options) as [OptionKind, number][];
        const conflict = agenda ? (agenda.has(o.shareId) ? agenda.get(o.shareId) : "inconnu") : null;
        return (
          <li key={o.shareId} className="flex flex-col gap-2 rounded-2xl bg-raised p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="font-display text-xl font-bold">{formatParis(o.pickupAt)}</p>
              <p className="text-right">
                <span className="block text-xs text-muted">Pour toi</span>
                <span className="font-display text-2xl font-bold text-brand tabular-nums">{formatEuros(o.netCents)}</span>
              </p>
            </div>
            <p>
              <strong>{o.pickupAddress}</strong>
              <br />→ {o.dropoffAddress}
            </p>
            <p className="text-sm text-muted">
              {o.passengers} passager{o.passengers > 1 ? "s" : ""} · {o.luggage} bagage{o.luggage > 1 ? "s" : ""} · {o.vehicleCategory === "van" ? "van" : "berline"}
              {options.length > 0 && ` · ${options.map(([k, q]) => (q > 1 ? `${OPTION_LABELS[k]} × ${q}` : OPTION_LABELS[k])).join(", ")}`}
            </p>
            <p className="text-sm">
              Partagée par <strong>{o.fromCompany}</strong>
              {o.targeted && <span className="ml-2 rounded-md bg-brand-soft px-1.5 py-0.5 text-xs font-semibold">Pour toi seulement</span>}
              <span className="text-muted"> · jusqu&apos;au {time(o.expiresAt)}</span>
            </p>
            {conflict && (
              <p className="rounded-xl bg-accent-soft p-3 text-sm text-ink">
                {conflict === "absence" ? "Tu as déclaré une absence sur ce créneau."
                  : conflict === "course" ? "Risque de chevauchement avec une course dans ton agenda."
                  : "Agenda non vérifié."} Vérifie ton planning avant d&apos;accepter.
              </p>
            )}
            <AcceptButton shareId={o.shareId} />
          </li>
        );
      })}
    </ul>
  );
}

export default function OffersPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Courses proposées</h1>
      <p className="text-muted">Des collègues te proposent ces courses. Le client reste le leur : tu ne le démarches pas ensuite.</p>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Offers />
      </Suspense>
    </main>
  );
}
