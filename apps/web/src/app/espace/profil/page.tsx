import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getProfile } from "@/lib/drivers/profile";
import { isDriverPilot } from "@/lib/pilot-config";
import { ProfileForm } from "./profile-form";
import { getPilotBookingPage } from "@/lib/drivers/pilot-booking-page";
import { PilotBookingCard } from "@/components/pilot-booking-card";

export const metadata: Metadata = { title: "Mon profil" };

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const profile = await getProfile(id);
  if (!profile) return null;
  const pilot = isDriverPilot(process.env);
  const bookingPage = pilot ? await getPilotBookingPage(id) : null;
  return (
    <>
      {bookingPage ? <PilotBookingCard state={bookingPage} /> : <section className="flex flex-col gap-2 rounded-2xl bg-raised p-4">
        <p className="text-sm text-muted">Ta page de réservation</p>
        <p className="font-semibold">/{profile.slug}</p>
        <a href={`/${profile.slug}`} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center rounded-xl border border-line px-4 text-sm font-semibold">
          Voir ma page
        </a>
        <p className="text-xs text-muted">Le lien ne change pas, pour que les liens déjà envoyés à tes clients continuent de marcher. Écris à XCELL pour le modifier.</p>
      </section>}
      {pilot && (
        <nav className="grid gap-2 sm:grid-cols-2" aria-label="Réglages pilote">
          <Link href="/espace/profil/zones" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold text-brand">
            Mes zones de prise en charge
          </Link>
          <Link href="/entreprises" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold text-brand">
            Espace entreprise
          </Link>
          <Link href="/espace/profil/flotte" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold text-brand">Mon équipe et ma flotte</Link>
          <Link href="/espace/profil/vehicules" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold text-brand">
            Mes véhicules et échéances
          </Link>
          <Link href="/espace/profil/bagages" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold text-brand">
            Capacité bagages
          </Link>
        </nav>
      )}
      <ProfileForm values={profile} />
    </>
  );
}

export default function ProfilePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Mon profil</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
