import { Back } from "@/components/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { isDriverPilot } from "@/lib/pilot-config";
import { CapacityForm } from "./capacity-form";

export const metadata: Metadata = { title: "Capacité bagages", robots: { index: false, follow: false } };
type Vehicle = { id: string; make: string; model: string; seats: number; luggage_capacity: number | null };

async function getVehicles(driverId: string): Promise<Vehicle[] | null> {
  try {
    const [rows] = await withUser(driverId, (sql) => [
      sql`SELECT id, make, model, seats, luggage_capacity FROM app.vehicles
        WHERE driver_id = ${driverId}::uuid AND is_active ORDER BY created_at, id`,
    ]);
    return rows as Vehicle[];
  } catch {
    return null;
  }
}

export default async function LuggagePage() {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const driverId = await driverIdOrRedirect();
  const vehicles = await getVehicles(driverId);
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
      <Back href="/espace/profil">Mon profil</Back>
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Capacité bagages</h1>
      <p className="text-muted">Pour chaque véhicule, indique le nombre de valises standard transportables quand toutes ses places passager sont occupées. Les bagages hors gabarit restent à confirmer.</p>
      {vehicles === null ? <p className="rounded-xl bg-accent-soft p-4">Impossible de charger tes véhicules.</p> :
        vehicles.length ? vehicles.map((v) => <CapacityForm key={v.id} id={v.id} label={`${v.make} ${v.model}`} seats={v.seats} capacity={v.luggage_capacity} />) :
          <p>Tu n’as pas encore de véhicule actif. <Link href="/espace/facturation" className="font-semibold text-brand underline">Renseigner mon véhicule</Link></p>}
    </main>
  );
}
