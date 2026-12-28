import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader } from "@/components/relais-mark";
import { PageHead } from "@/components/ui";
import { groupRows, PERIODS, rate, readAcquisition, type Totals } from "@/lib/acquisition";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { AI_SOURCES, SEARCH_SOURCES, SOURCE_LABELS } from "@/lib/visit-source";
import { IndexNowForm } from "./indexnow-form";

export const metadata: Metadata = { title: "Visites et demandes", robots: { index: false } };

function Table({ id, title, head, rows }: { id: string; title: string; head: string; rows: [string, Totals][] }) {
  return (
    <section aria-labelledby={id} className="grid min-w-0 gap-3">
      <h2 id={id} className="text-xl">{title}</h2>
      <table className="w-full text-left text-sm tabular-nums">
        <thead className="text-muted"><tr className="border-b border-line"><th scope="col" className="py-2 font-normal">{head}</th>{["Arrivées", "Demandes", "Confirmées", "Taux"].map((x, i) => <th key={x} scope="col" className={`py-2 pl-3 text-right font-normal ${i === 2 ? "max-sm:hidden" : ""}`}>{x}</th>)}</tr></thead>
        <tbody className="divide-y divide-hairline">{rows.map(([name, t]) => (
          <tr key={name}><th scope="row" className="break-all py-2.5 font-medium">{name}</th><td className="pl-3 text-right">{t.arrivals}</td><td className="pl-3 text-right">{t.requests}</td><td className="pl-3 text-right max-sm:hidden">{t.confirmed}</td><td className="pl-3 text-right">{rate(t)}</td></tr>
        ))}</tbody>
      </table>
    </section>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  await connection();
  const adminId = await adminIdOrNotFound(), asked = Number((await searchParams).jours), days = PERIODS.find((p) => p === asked) ?? 28, rows = await readAcquisition(adminId, days);
  if (!rows) return <p className="rounded-2xl border border-line bg-raised p-5">Le comptage n’est pas encore installé sur cette base (mise à jour 0116).</p>;
  const sum = groupRows(rows, () => "tout")[0]?.[1] ?? { arrivals: 0, requests: 0, confirmed: 0 }, part = (set: ReadonlySet<string>) => rows.filter((r) => set.has(r.source)).reduce((n, r) => n + r.arrivals, 0);
  return (
    <>
      <nav aria-label="Période" className="flex gap-2">{PERIODS.map((p) => <Link key={p} href={`/admin/acquisition?jours=${p}`} aria-current={p === days ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium ${p === days ? "bg-ink text-surface" : "bg-sunken"}`}>{p} jours</Link>)}</nav>
      <dl className="grid grid-cols-2 gap-y-5 border-y border-line py-5 sm:grid-cols-4">
        {[["Arrivées", sum.arrivals], ["Par un moteur", part(SEARCH_SOURCES)], ["Par une IA", part(AI_SOURCES)], ["Demandes", sum.requests === 0 ? 0 : `${sum.requests}, dont ${sum.confirmed} confirmée${sum.confirmed > 1 ? "s" : ""}`]].map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="mt-0.5 text-xl font-semibold tabular-nums">{v}</dd></div>)}
      </dl>
      {rows.length === 0 ? <p className="text-muted">Aucune arrivée comptée sur cette période.</p> : <>
        <Table id="sources" title="D’où ils viennent" head="Source" rows={groupRows(rows, (r) => SOURCE_LABELS[r.source])} />
        <Table id="pages" title="Où ils arrivent" head="Page" rows={groupRows(rows, (r) => r.page).slice(0, 30)} />
      </>}
      <p className="text-sm text-muted">Compteurs par jour, sans cookie ni donnée sur la personne. Ceux qui refusent d’être suivis ne sont pas comptés, et une page rechargée perd sa source : lis des tendances, pas des chiffres exacts. Les mots recherchés, impressions et clics sont dans la Search Console.</p>
      <section aria-labelledby="indexnow" className="grid gap-3 border-t border-line pt-6">
        <h2 id="indexnow" className="text-xl">Prévenir Bing et ses partenaires</h2>
        <p className="text-sm text-muted">À faire après l’ouverture d’une ville ou une nouvelle page. Une réponse 200 veut dire « reçu », pas « affiché dans les résultats ». Google n’utilise pas ce service.</p>
        <IndexNowForm />
      </section>
    </>
  );
}

export default function AcquisitionPage({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-5 py-6">
      <PageHead title="Visites et demandes" lead="Ce que rapportent les moteurs, les IA et chaque page." />
      <Suspense fallback={<RelaisLoader />}><Content searchParams={searchParams} /></Suspense>
    </main>
  );
}
