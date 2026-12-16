import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getBilling } from "@/lib/drivers/billing";
import { BillingForm } from "./billing-form";

export const metadata: Metadata = { title: "Ma facturation" };

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const { complete, ...values } = await getBilling(id);
  return (
    <>
      {!complete && (
        <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm">
          Tant qu&apos;une information manque, tes factures et bons affichent « à compléter ». Remplis tout pour des documents en règle.
        </p>
      )}
      <BillingForm values={values} />
    </>
  );
}

export default function BillingPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Ma facturation</h1>
      <p className="text-muted">Ces informations figurent sur tes factures et tes bons de réservation.</p>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
