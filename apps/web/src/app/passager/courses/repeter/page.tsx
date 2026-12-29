import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { OPTION_LABELS, type OptionKind } from "@relais/shared";
import { Back, Notice, PageHead, RouteLine } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { repeatSource } from "@/lib/bookings/passenger-series";
import { passengerIdentity } from "@/lib/passenger-identity";
import { hasFullApp } from "@/lib/pilot-config";
import { weekDay } from "@/lib/repeat-dates";
import { RepeatForm } from "./repeat-form";

export const metadata: Metadata = { title: "Répéter ce trajet", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function RepeatPage({ searchParams }: { searchParams: Promise<{ reference?: string | string[] }> }) {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const me = passengerIdentity(await getCurrentUser());
  if (!me) redirect("/passager");
  const src = await repeatSource(me.id, (await searchParams).reference).catch(() => null);
  const options = src ? (Object.keys(src.options) as OptionKind[]).map((k) => OPTION_LABELS[k]) : [];
  return (
    <main className="mx-auto grid w-full max-w-xl grid-cols-1 gap-6 px-5 py-8">
      <Back href="/passager/courses">Mes réservations</Back>
      <PageHead title="Répéter ce trajet" lead={src ? `Avec ${src.company}, au nom de ${src.clientName}.` : undefined} />
      {src ? <>
        <section aria-label="Trajet" className="grid gap-4 rounded-2xl border border-line bg-raised p-5">
          <RouteLine from={src.pickup.label} to={src.dropoff.label} />
          <p className="border-t border-hairline pt-3 text-sm text-muted">{[`${src.passengers} passager${src.passengers > 1 ? "s" : ""}`, `${src.luggage} bagage${src.luggage > 1 ? "s" : ""}`, ...options].join(", ")}</p>
        </section>
        <RepeatForm reference={src.reference} pickup={src.pickup.label} day={weekDay(src.pickupAt)} time={src.pickupAt.slice(11, 16)} />
      </> : <Notice>Cette course ne peut pas être répétée. Une course confirmée ou terminée, réservée depuis votre compte, peut l’être depuis Mes réservations.</Notice>}
    </main>
  );
}
