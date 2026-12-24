import { formatParis } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getBooking } from "@/lib/bookings/list";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getReliability, reliabilityLabel } from "@/lib/sharing/reliability";
import { isDriverPilot } from "@/lib/pilot-config";
import { SHARE_MESSAGES } from "@/lib/share-messages";
import { getShareState, recentColleagues } from "@/lib/sharing/shares";
import { offeredShareTiming,shareWindowStatus } from "@/lib/sharing/pilot-owner-followup";
import { ShareForm } from "./share-form";

export const metadata: Metadata = { title: "Partager une course" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  const b = await getBooking(driverId, id);
  if (!b || !b.isOwner) notFound();
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT status, default_share_commission_bp FROM app.drivers WHERE id = ${driverId}`]);
  const me = (rows as { status: string; default_share_commission_bp: number }[])[0];
  const [state, colleagues] = await Promise.all([getShareState(driverId, id), recentColleagues(driverId)]);
  const reliability = await getReliability(driverId, colleagues.map((c) => c.id));
  const recent = colleagues.map((c) => {
    const r = reliability.get(c.id);
    return r ? { ...c, reliability: reliabilityLabel(r) } : c;
  });
  const shareWindow=shareWindowStatus(b.pickupAt,new Date());
  const expired=state?.status==="offered"&&offeredShareTiming(b.pickupAt,state.expiresAt,new Date())==="expired";
  const blocked =
    me?.status !== "verified" ? SHARE_MESSAGES.not_verified : b.status !== "confirmed" || b.source === "share" || state ? SHARE_MESSAGES.not_shareable : shareWindow==="available"?null:shareWindow==="past"?"Départ passé : vérifie le dossier.":shareWindow==="too_late"?"La prise en charge est dans une heure ou moins : aucun nouveau partage en ligne.":"Horaire à vérifier avant le partage.";
  return (
    <>
      <section className="rounded-2xl border border-line bg-raised p-4">
        <p className="font-display text-xl font-bold">{formatParis(b.pickupAt)}</p>
        <p className="text-sm">
          {b.pickupAddress} → {b.dropoffAddress}
        </p>
      </section>
      {!blocked && b.source === "platform" && (
        <p className="rounded-2xl bg-accent-soft p-4 text-sm">
          Course d&apos;une plateforme : vérifie que ton contrat avec elle te permet de la confier à un collègue. La plateforme te paie ; tu
          reverses sa part au collègue.
        </p>
      )}
      {blocked ? (
        <div className="grid gap-2 rounded-2xl bg-accent-soft p-4"><p>{expired?"La proposition précédente a expiré. Vérifie son état et retire-la dans le dossier avant un nouveau partage, s’il est autorisé.":blocked}</p><Link href={`/espace/courses/${id}`} className="inline-flex min-h-11 w-fit items-center font-semibold text-brand">Revenir au dossier</Link></div>
      ) : (
        <ShareForm allowZeroCommission={isDriverPilot(process.env)} bookingId={id} totalCents={b.totalCents} defaultCommission={Math.round(Number(me!.default_share_commission_bp) / 100)} recent={recent} />
      )}
    </>
  );
}

export default function SharePage(props: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/espace/courses" className="text-sm font-semibold text-brand underline">
        ← Mes courses
      </Link>
      <h1 className="font-display text-3xl font-bold">Partager la course</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}
