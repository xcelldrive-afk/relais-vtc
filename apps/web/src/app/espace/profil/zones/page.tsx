import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { isDriverPilot } from "@/lib/pilot-config";
import { ZonesForm } from "./zones-form";

export const metadata: Metadata = { title: "Mes zones de prise en charge", robots: { index: false, follow: false } };

async function getZones(driverId: string): Promise<string[] | null> {
  try {
    const [rows] = await withUser(driverId, (sql) => [
      sql`SELECT zones FROM app.driver_pickup_zones WHERE driver_id = ${driverId}`,
    ]);
    const result = rows[0]?.zones;
    return Array.isArray(result) && result.every((x) => typeof x === "string") ? result : [];
  } catch {
    return null;
  }
}

export default async function ZonesPage() {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const driverId = await driverIdOrRedirect();
  const selected = await getZones(driverId);

  return (
    <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
      <Link href="/espace/profil" className="w-fit font-semibold text-brand underline">← Mon profil</Link>
      <h1 className="font-display text-3xl font-bold">Mes zones de prise en charge</h1>
      <p className="text-muted">Chaque zone couvre 20 km à vol d’oiseau autour de la ville. Ce réglage aide uniquement l’administration du pilote à trouver des chauffeurs pour un départ. Il n’active aucun suivi de position ni engagement à accepter une course.</p>
      {selected === null ? <p className="rounded-xl bg-accent-soft p-4">Impossible de charger tes zones pour le moment.</p> : <ZonesForm key={selected.join(",")} selected={selected} />}
    </main>
  );
}
