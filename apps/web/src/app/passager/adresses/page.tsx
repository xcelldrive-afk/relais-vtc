import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Back, btn, PageHead } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { passengerIdentity } from "@/lib/passenger-identity";
import { hasFullApp } from "@/lib/pilot-config";
import { savedPlaces } from "@/lib/saved-places-server";
import { PlaceList } from "./place-list";

export const metadata: Metadata = { title: "Mes adresses", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function SavedPlacesPage() {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?espace=passager");
  const me = passengerIdentity(user);
  if (!me) redirect("/passager");
  const places = await savedPlaces(me.id).catch(() => null);
  return (
    <main className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-6 px-5 py-8">
      <Back href="/passager">Mon espace passager</Back>
      <PageHead title="Mes adresses" lead="Réservez en disant « de chez moi à la gare »." actions={<Link href="/reserver" className={btn.primary}><Icon name="plus" />Réserver un trajet</Link>} />
      {places ? <PlaceList places={places} /> : <p role="alert" className="rounded-2xl bg-accent-soft p-4">Vos adresses sont indisponibles. Réessayez dans un instant.</p>}
      <p className="text-sm text-muted">Vous seul les voyez. Un chauffeur ne reçoit que l’adresse du trajet que vous réservez.</p>
    </main>
  );
}
