import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RequestForm } from "@/app/[slug]/request-form";
import { Back, PageHead } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { bookingContactPrefill } from "@/lib/booking-contact";
import { passengerClientLink } from "@/lib/client-links";
import { passengerIdentity } from "@/lib/passenger-identity";
import { hasFullApp, isAccountBookingEnabled } from "@/lib/pilot-config";
import { getPublicDriver } from "@/lib/public-booking";
import { getRebook } from "@/lib/rides/client-extras";

export const metadata: Metadata = { title: "Réserver à nouveau", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

/** Même trajet ou retour, chez le même chauffeur. Le lien peut être partagé : les coordonnées du client ne sont pas reprises. */
export default async function RebookPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ sens?: string | string[] }> }) {
  const { token } = await params, back = (await searchParams).sens === "retour";
  const ride = await getRebook(token, back);
  const driver = ride && (await getPublicDriver(ride.slug));
  if (!ride || !driver) notFound();
  // Client connecté : mêmes règles que la page du chauffeur, sinon l'envoi serait refusé.
  const user = isAccountBookingEnabled(process.env) ? await getCurrentUser() : null;
  const identity = user && passengerIdentity(user);
  if (user && !identity) redirect("/passager");
  const link = identity ? await passengerClientLink(identity.id) : null;
  if (link && link.slug !== driver.slug) redirect("/reserver");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pb-12 pt-6">
      <Back href={`/suivi/${token}`}>Ma course</Back>
      <PageHead title={back ? "Réserver le retour" : "Réserver à nouveau"} lead={`Avec ${driver.company}. Votre trajet est repris : choisissez la date et l’heure. Le prix s’affiche avant l’envoi.`} />
      <RequestForm accountBooking={!!link} historyBooking={!!identity && !link} initialContact={identity ? bookingContactPrefill(identity, user?.name) : undefined} pilot={hasFullApp(process.env)} slug={driver.slug} seats={driver.seats} vehicle={driver.vehicleLabel} options={driver.options}
        initialFrom={ride.from} initialTo={ride.to} initialPassengers={driver.seats ? Math.min(ride.passengers, driver.seats) : ride.passengers} initialLuggage={ride.luggage} />
    </main>
  );
}
