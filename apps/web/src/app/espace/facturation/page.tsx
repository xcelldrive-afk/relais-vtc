import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getBilling } from "@/lib/drivers/billing";
import { storageConfigured } from "@/lib/storage";
import { listVehiclePhotos } from "@/lib/vehicles/photos";
import { BillingForm } from "./billing-form";
import { VehiclePhotos } from "./vehicle-photos";

export const metadata: Metadata = { title: "Ma facturation" };

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const [{ complete, ...values }, photos] = await Promise.all([getBilling(id), listVehiclePhotos(id)]);
  return (
    <>
      {!complete && (
        <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm">
          Tant qu&apos;une information manque, tes factures et bons affichent « à compléter ». Remplis tout pour des documents en règle.
        </p>
      )}
      <BillingForm values={values} />
      <section aria-labelledby="photos" className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
        <h2 id="photos" className="font-display text-lg font-bold">Photos du véhicule</h2>
        <VehiclePhotos photos={photos?.photos ?? []} enabled={storageConfigured()} hasVehicle={!!photos} />
      </section>
    </>
  );
}

export default function BillingPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Ma facturation</h1>
      <p className="text-muted">Ces informations figurent sur tes factures et tes bons de réservation.</p>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
