import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getProfile } from "@/lib/drivers/profile";
import { hasFullApp } from "@/lib/pilot-config";
import { group, PageHead, Row } from "@/components/ui";
import { ProfileForm } from "./profile-form";
import { getPilotBookingPage } from "@/lib/drivers/pilot-booking-page";
import { PilotBookingCard } from "@/components/pilot-booking-card";

export const metadata: Metadata = { title: "Mon profil" };

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const profile = await getProfile(id);
  if (!profile) return null;
  const pilot = hasFullApp(process.env);
  const bookingPage = pilot ? await getPilotBookingPage(id) : null;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
      <div className="grid min-w-0 gap-5 lg:order-2">
      {!bookingPage && <section className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
        <p className="text-sm text-muted">Ta page de réservation</p>
        <p className="font-semibold">/{profile.slug}</p>
        <a href={`/${profile.slug}`} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center rounded-xl border border-line px-4 text-sm font-semibold">
          Voir ma page
        </a>
        <p className="text-xs text-muted">Le lien ne change pas, pour que les liens déjà envoyés à tes clients continuent de marcher. Écris à XCELL pour le modifier.</p>
      </section>}
      <nav className={group} aria-label="Annuaire public">
        <Row href="/espace/profil/pret" detail="Ce qui est fait et ce qu’il reste">Recevoir des réservations</Row>
        <Row href="/espace/profil/confirmation" detail="Tes réservations en ligne, sans attendre ta réponse">Confirmation automatique</Row>
        <Row href="/espace/profil/courses-xcell" detail="Courses déjà confirmées, près de chez toi">Courses XCELL</Row>
        <Row href="/espace/profil/fiche" detail="Langues, services, paiements acceptés">Ma fiche publique</Row>
        <Row href="/espace/profil/annuaire" detail="Où les clients te trouvent et réservent">Mes villes dans l&apos;annuaire</Row>
      </nav>
      {pilot && (
        <nav className={group} aria-label="Réglages d&apos;activité">
          <Row href="/espace/profil/zones">Mes zones de prise en charge</Row>
          <Row href="/espace/profil/vehicules" detail="Fiche, places, bagages et échéances">Mes véhicules</Row>
          <Row href="/espace/profil/flotte">Mon équipe et ma flotte</Row>
          <Row href="/entreprises">Espace entreprise</Row>
        </nav>
      )}
      </div>
      <div className="grid min-w-0 gap-5">
        <ProfileForm values={profile} />
        {bookingPage && <PilotBookingCard state={bookingPage} />}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl lg:max-w-5xl flex-col gap-5 px-5 py-8">
      <PageHead title="Mon profil" />
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
