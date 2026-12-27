import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { NO_SURCHARGE } from "@relais/shared";
import { connection } from "next/server";
import { Suspense } from "react";
import { parseRideContinuation } from "@/lib/bookings/tariff-continuation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { EDITABLE_OPTIONS, getDriverPricing } from "@/lib/drivers/tariffs";
import { centsToInput } from "@/lib/money-input";
import { TariffsForm } from "./tariffs-form";

export const metadata: Metadata = { title: "Mes tarifs" };

type Search = { suite?: string | string[]; client?: string | string[]; depuis?: string | string[]; type?: string | string[] };

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const { tariff, options } = await getDriverPricing(id);
  const extra = tariff?.surcharge ?? NO_SURCHARGE, pct = (n: number) => (n > 0 ? String(n) : "");
  return (
    <TariffsForm
      surcharge={{ nightPct: pct(extra.nightPct), nightFrom: extra.nightFrom, nightTo: extra.nightTo, sundayPct: pct(extra.sundayPct) }}
      continuation={parseRideContinuation(await searchParams)}
      values={{
        base: centsToInput(tariff?.baseCents),
        perKm: centsToInput(tariff?.perKmCents),
        perMin: centsToInput(tariff?.perMinCents),
        minimum: centsToInput(tariff?.minimumCents),
      }}
      options={EDITABLE_OPTIONS.map((kind) => ({ kind, offered: options[kind] !== undefined, price: centsToInput(options[kind]) }))}
    />
  );
}

export default function TariffsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl lg:max-w-5xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes tarifs et options</h1>
      <p className="text-muted">Le simulateur et tes devis utilisent cette grille. Une course déjà confirmée garde son prix.</p>
      <Suspense fallback={<RelaisLoader />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
