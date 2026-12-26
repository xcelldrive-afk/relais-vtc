import { formatParis, OPTION_LABELS, type OptionKind } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader } from "@/components/relais-mark";
import { checkOfferAgenda } from "@/lib/dispatch/offer-agenda";
import { listActiveVehicles, vehicleWarning } from "@/lib/dispatch/vehicle-fit";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { listMyOffers } from "@/lib/sharing/shares";
import { OfferStage } from "./offer-stage";

export const metadata: Metadata = { title: "Course proposée" };
const CATEGORY: Record<string, string> = { van: "Van", berline: "Berline", premium: "Premium", electrique: "Électrique" };

async function Offer({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  // La base ne liste que les offres ouvertes à ce chauffeur : une offre prise ou retirée n'apparaît plus.
  const o = (await listMyOffers(driverId)).find((x) => x.shareId === id);
  if (!o || o.expiresAt <= new Date()) return (
    <div className="my-auto grid gap-4 text-center">
      <h1 className="font-display text-2xl font-bold">Cette course n&apos;est plus disponible</h1>
      <p className="text-muted">Elle a été prise, retirée, ou le délai est passé.</p>
      <Link href="/espace/propositions" className="flex min-h-12 items-center justify-center rounded-2xl bg-brand px-4 font-bold text-brand-ink">Voir les autres courses</Link>
    </div>
  );
  const [agenda, vehicles] = await Promise.all([checkOfferAgenda(driverId, [o]), listActiveVehicles(driverId)]);
  const conflict = agenda.get(o.shareId);
  const options = (Object.entries(o.options) as [OptionKind, number][]).map(([k, q]) => (q > 1 ? `${OPTION_LABELS[k]} × ${q}` : OPTION_LABELS[k]));
  return <OfferStage shareId={o.shareId} netCents={o.netCents} expiresAt={o.expiresAt.toISOString()} from={o.fromCompany} pickup={o.pickupAddress} dropoff={o.dropoffAddress}
    when={formatParis(o.pickupAt)}
    details={[CATEGORY[o.vehicleCategory] ?? "Véhicule à vérifier", `${o.passengers} passager${o.passengers > 1 ? "s" : ""}`, `${o.luggage} bagage${o.luggage > 1 ? "s" : ""}`, ...options]}
    vehicle={vehicleWarning(o, vehicles)}
    warning={conflict === null ? null : conflict === "absence" ? "Tu as déclaré une absence sur ce créneau." : conflict === "course" ? "Cette course peut chevaucher une autre course de ton agenda." : conflict === "prive" ? "Tu as un rendez-vous privé à cette heure." : "Agenda non vérifié : contrôle ton planning avant d'accepter."} />;
}

export default function OfferPage(props: { params: Promise<{ id: string }> }) {
  return (
    <main className="fixed inset-0 z-50 overflow-y-auto bg-surface text-ink">
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <Suspense fallback={<RelaisLoader label="Chargement de l'offre…" />}><Offer {...props} /></Suspense>
      </div>
    </main>
  );
}
