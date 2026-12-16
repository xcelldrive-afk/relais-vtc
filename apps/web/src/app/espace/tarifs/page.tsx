import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { EDITABLE_OPTIONS, getDriverPricing } from "@/lib/drivers/tariffs";
import { centsToInput } from "@/lib/money-input";
import { TariffsForm } from "./tariffs-form";

export const metadata: Metadata = { title: "Mes tarifs" };

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const { tariff, options } = await getDriverPricing(id);
  return (
    <TariffsForm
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

export default function TariffsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Mes tarifs et options</h1>
      <p className="text-muted">Le simulateur et tes devis utilisent cette grille. Une course déjà confirmée garde son prix.</p>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
