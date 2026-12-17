import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getClientRef } from "@/lib/clients";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getDriverPricing } from "@/lib/drivers/tariffs";
import { listPartnerChoices } from "@/lib/partners";
import { NewRideForm } from "./new-ride-form";

export const metadata: Metadata = { title: "Nouvelle course" };

async function Content({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const { tariff, options } = await getDriverPricing(id);
  if (!tariff) {
    return (
      <section className="flex flex-col gap-3 rounded-2xl bg-accent-soft p-5">
        <p className="font-semibold">Renseigne d&apos;abord tes tarifs.</p>
        <p className="text-sm">Le prix de chaque course vient de ta grille : prise en charge, prix au kilomètre, options.</p>
        <Link href="/espace/tarifs" className="flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
          Mes tarifs
        </Link>
      </section>
    );
  }
  const { client } = await searchParams;
  const [initialClient, partners] = await Promise.all([client ? getClientRef(id, client) : null, listPartnerChoices(id)]);
  return <NewRideForm offered={options} initialClient={initialClient} partners={partners} />;
}

export default function NewRidePage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Nouvelle course</h1>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
