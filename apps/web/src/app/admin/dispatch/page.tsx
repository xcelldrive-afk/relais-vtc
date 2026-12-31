import { Back } from "@/components/ui";
import { formatParis } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { rankDispatch } from "@/lib/dispatch/rank";
import { DEMO_PICKUP, dispatchScenario, DISPATCH_SCENARIOS } from "@/lib/dispatch/scenarios";
import { hasFullApp } from "@/lib/pilot-config";

export const metadata: Metadata = { title: "Simulation de dispatch", robots: { index: false, follow: false } };

const reasons = {
  "non-verifie": "Chauffeur non vérifié",
  documents: "Justificatifs non valides",
  zone: "Zone non desservie",
  categorie: "Catégorie de véhicule différente",
  indisponible: "Chauffeur indisponible",
  capacite: "Places ou bagages insuffisants",
  "approche-inconnue": "Durée d’approche inconnue",
  "agenda-absence": "Absence déclarée sur le créneau",
  "agenda-course": "Chevauchement avec une course ou son battement",
  "agenda-inconnu": "Agenda non vérifié",
  "trop-tard": "Arrivée au-delà du délai demandé",
};

export default async function DispatchPage({ searchParams }: { searchParams: Promise<{ scenario?: string | string[] }> }) {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  await adminIdOrNotFound();
  const { scenario, candidates } = dispatchScenario((await searchParams).scenario);
  const { eligible, excluded } = rankDispatch(scenario, candidates);
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-8">
      <Back href="/admin">Administration</Back>
      <header className="grid gap-2">
        <p className="text-sm font-bold text-brand">Données fictives</p>
        <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Simulation de dispatch</h1>
        <p className="text-muted">Comparez les chauffeurs selon leurs justificatifs, leur zone, les places disponibles et le temps avant la prise en charge. La simulation n’envoie aucune offre.</p>
      <Link href="/admin/dispatch/tests" className="inline-flex min-h-11 items-center font-semibold text-brand underline">Suivi des exercices GPS sur comptes testeurs</Link>
      </header>
      <nav aria-label="Scénarios" className="flex flex-wrap gap-2">
        {DISPATCH_SCENARIOS.map((s) => (
          <Link key={s.id} href={`/admin/dispatch?scenario=${s.id}`} aria-current={scenario.id === s.id ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-xl border px-3 font-semibold ${scenario.id === s.id ? "border-brand bg-brand-soft text-brand" : "border-line bg-raised"}`}>
            {s.title}
          </Link>
        ))}
      </nav>
      <section className="grid gap-1 rounded-2xl border border-line bg-raised p-4">
        <h2 className="font-display text-xl font-bold">{scenario.title} · Nantes</h2>
        <p>{scenario.passengers} passagers · {scenario.luggage} bagages · {scenario.category === "van" ? "Van requis" : "Berline ou van"} · délai max. {scenario.maxWaitSeconds / 60} min</p>
        {scenario.id === "agenda" && <p className="text-sm text-muted">Prise en charge fictive : {formatParis(DEMO_PICKUP)} · trajet 30 min · battement 15 min.</p>}
      </section>
      <section className="grid gap-2" aria-labelledby="compatibles">
        <h2 id="compatibles" className="font-display text-xl font-bold">Chauffeurs compatibles</h2>
        {eligible.length ? (
          <ol className="grid gap-2">
            {eligible.map((d, index) => (
              <li key={d.id} className={`flex items-center justify-between gap-3 rounded-xl p-3 ${index === 0 ? "bg-brand-soft" : "bg-raised"}`}>
                <strong>{index + 1}. {d.id}</strong>
                <span>Approche : {Math.ceil(d.etaSeconds / 60)} min{index === 0 ? " · recommandé" : ""}</span>
              </li>
            ))}
          </ol>
        ) : <p className="rounded-xl bg-accent-soft p-3">Aucun chauffeur ne répond à tous les critères. Pas d’attribution proposée.</p>}
      </section>
      <section className="grid gap-2" aria-labelledby="ecartes">
        <h2 id="ecartes" className="font-display text-xl font-bold">Chauffeurs écartés</h2>
        <ul className="grid gap-2">
          {excluded.map((d) => (
            <li key={d.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-raised p-3">
              <strong>{d.id}</strong><span className="text-muted">{reasons[d.reason]}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
