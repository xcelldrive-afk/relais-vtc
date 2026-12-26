import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getBooking } from "@/lib/bookings/list";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getProfile } from "@/lib/drivers/profile";
import { signFontVw, welcomeSign } from "@/lib/rides/welcome-sign";
import { getShareState } from "@/lib/sharing/shares";
import { KeepAwake } from "./keep-awake";

export const metadata: Metadata = { title: "Pancarte d'accueil", robots: { index: false } };

async function Sign({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  const b = await getBooking(driverId, id);
  if (!b || (!b.isOwner && !b.assignedToMe)) notFound();
  // La marque montrée au passager est toujours celle du chauffeur qui détient la course.
  const company = b.isOwner ? ((await getProfile(driverId))?.companyName ?? null) : ((await getShareState(driverId, id))?.fromCompany ?? null);
  const sign = welcomeSign({ passengerName: b.passengerName, clientName: b.isOwner ? b.clientName : null, company, platform: b.platform });
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white text-black">
      <KeepAwake />
      <Link href={`/espace/courses/${id}`} className="m-3 flex min-h-11 w-fit items-center rounded-xl border border-black/20 px-4 text-sm font-semibold">
        ← Retour à la course
      </Link>
      {sign ? (
        <div className="flex grow flex-col items-center justify-center gap-6 px-4 text-center">
          <p className="font-display font-bold leading-tight break-words" style={{ fontSize: `${signFontVw(sign.name)}vw` }}>
            {sign.name}
          </p>
          {sign.caption && <p className="text-[5vw] font-semibold text-black/60">{sign.caption}</p>}
        </div>
      ) : (
        <p className="m-auto px-6 text-center text-lg">Le nom du passager n&apos;est pas renseigné sur cette course.</p>
      )}
      <p className="pb-4 text-center text-xs text-black/50">Tourne le téléphone à l&apos;horizontale pour un nom plus grand.</p>
    </div>
  );
}

export default function SignPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<RelaisLoader className="p-6" />}>
      <Sign params={params} />
    </Suspense>
  );
}
