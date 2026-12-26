import { isMistralIntakeAvailable } from "@/lib/intake/extract-mistral";
import { hasFullApp } from "@/lib/pilot-config";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { tariffsForRideHref } from "@/lib/bookings/tariff-continuation";
import { parseTemplateKind, rideTemplate } from "@/lib/bookings/template";
import { getClientRef } from "@/lib/clients";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getDriverPricing } from "@/lib/drivers/tariffs";
import { listPartnerChoices } from "@/lib/partners";
import { NewRideForm } from "./new-ride-form";

export const metadata: Metadata = { title: "Nouvelle course" };

type Search = { client?: string; depuis?: string; type?: string };

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const { tariff, options } = await getDriverPricing(id);
  const { client, depuis, type } = await searchParams;
  if (!tariff) {
    return (
      <section className="flex flex-col gap-3 rounded-2xl bg-accent-soft p-5">
        <p className="font-semibold">Renseigne d&apos;abord tes tarifs.</p>
        <p className="text-sm">Renseigne ta grille une seule fois. Après l’enregistrement, tu reprendras cette course.</p>
        <Link href={tariffsForRideHref({ client, depuis, type })} className="flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
          Configurer mes tarifs
        </Link>
      </section>
    );
  }
  const kind = parseTemplateKind(type);
  const [initialClient, partners, template] = await Promise.all([
    client ? getClientRef(id, client) : null,
    listPartnerChoices(id),
    kind && depuis ? rideTemplate(id, depuis, kind, options) : null,
  ]);
  return (
    <>
      {template && (
        <p className="rounded-2xl bg-brand-soft p-4 text-sm">
          {template.kind === "return" ? "Course retour : départ et arrivée inversés." : "Même course, une autre fois."} Vérifie la date et l&apos;heure. Le prix est recalculé avec tes tarifs du jour.
        </p>
      )}
      <NewRideForm reader={isMistralIntakeAvailable(process.env) ? "mistral" : process.env.ANTHROPIC_API_KEY?.trim() ? "anthropic" : "local"} transportPilot={hasFullApp(process.env)} offered={options} initialClient={initialClient} partners={partners} template={template} />
    </>
  );
}

export default function NewRidePage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Nouvelle course</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
