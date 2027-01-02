import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { group, Row } from "@/components/ui";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getLetterhead } from "@/lib/documents/letterhead";
import { getBilling } from "@/lib/drivers/billing";
import { hasFullApp } from "@/lib/pilot-config";
import { storageConfigured } from "@/lib/storage";
import { listVehiclePhotos } from "@/lib/vehicles/photos";
import { BillingForm } from "./billing-form";
import { LetterheadForm, LogoPicker } from "./letterhead-form";
import { VehiclePhotos } from "./vehicle-photos";

export const metadata: Metadata = { title: "Ma facturation" };

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const pilot = hasFullApp(process.env);
  const [{ complete, ...values }, photos, head] = await Promise.all([getBilling(id), pilot ? null : listVehiclePhotos(id), getLetterhead(id)]);
  const logo = head.logo && `data:${head.logo.type};base64,${Buffer.from(head.logo.bytes).toString("base64")}`;
  return (
    <>
      {!complete && (
        <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm">
          Tant qu&apos;une information manque, ton bon de commande n&apos;est pas en règle lors d&apos;un contrôle, et tes clients ne reçoivent pas leur facture.
        </p>
      )}
      <BillingForm values={values} vehicle={!pilot} />
      {pilot && <div className={group}><Row href="/espace/profil/vehicules" detail={values.plate ? `${values.make} ${values.model}, ${values.plate}` : "À renseigner : l’immatriculation figure sur ton bon de commande."}>Véhicule</Row></div>}
      <section id="en-tete" aria-labelledby="en-tete-titre" className="flex scroll-mt-24 flex-col gap-4 rounded-2xl border border-line bg-raised p-4">
        <div>
          <h2 id="en-tete-titre" className="font-display text-lg font-bold">En-tête de tes devis et factures</h2>
          <p className="mt-1 text-sm text-muted">Ton logo et tes coordonnées, imprimés en haut de chaque document.</p>
        </div>
        <LogoPicker logo={logo} />
        <LetterheadForm values={head.values} />
      </section>
      {!pilot && <section aria-labelledby="photos" className="flex scroll-mt-24 flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
        <h2 id="photos" className="font-display text-lg font-bold">Photos du véhicule</h2>
        <VehiclePhotos photos={photos?.photos ?? []} enabled={storageConfigured()} hasVehicle={!!photos} />
      </section>}
    </>
  );
}

export default function BillingPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Ma facturation</h1>
      <p className="text-muted">Ces informations figurent sur tes devis, tes factures et tes bons de commande.</p>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
