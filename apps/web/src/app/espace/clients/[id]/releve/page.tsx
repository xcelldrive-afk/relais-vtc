import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Back, btn, group, MonthNav, PageHead } from "@/components/ui";
import { monthLabel } from "@/lib/business-statement";
import { getClientStatement, rideState, statementTotals, stateText, type StatementRide } from "@/lib/client-statement";
import { parseMonth, shiftMonth } from "@/lib/documents/list";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { hasFullApp } from "@/lib/pilot-config";

export const metadata: Metadata = { title: "Relevé du client" };
const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);

const Ride = ({ r }: { r: StatementRide }) => (
  <li>
    <Link href={`/espace/courses/${r.id}`} prefetch={false} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 p-4 hover:bg-sunken">
      <span className="font-medium">{day(r.pickupAt)}</span><span className="font-medium tabular-nums">{formatEuros(r.cents)}</span>
      <span className="col-span-2 break-words text-sm text-muted">{r.from} vers {r.to}{r.absent ? ". Client absent" : ""}</span>
      <span className="col-span-2 break-words text-sm text-muted">{[r.invoice ? `Facture ${r.invoice}` : "Facture pas encore remise", rideState(r) === "inconnu" ? "règlement à noter" : stateText(r)].join(", ")}</span>
    </Link>
  </li>
);

export default async function ClientStatementPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mois?: string }> }) {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const driverId = await driverIdOrRedirect();
  const { id } = await params, month = parseMonth((await searchParams).mois), current = parseMonth(undefined);
  const s = await getClientStatement(driverId, id, month);
  if (!s) notFound();
  const t = statementTotals(s), base = `/espace/clients/${id}/releve`, empty = s.rides.length + s.extras.length === 0;
  return (
    <main className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-6 px-5 py-8">
      <Back href={`/espace/clients/${id}`}>{s.client}</Back>
      <PageHead title="Relevé du mois" lead={`Les courses de ${s.company ?? s.client}, à lui envoyer en un seul document.`} />
      <MonthNav id="mois" label={monthLabel(month)} previous={`${base}?mois=${shiftMonth(month, -1)}`} next={month < current ? `${base}?mois=${shiftMonth(month, 1)}` : undefined} />
      {empty ? <p className="text-muted">Aucune course terminée ce mois-ci.</p> : <>
        <section aria-labelledby="total" className="grid gap-4">
          <h2 id="total" className="flex flex-wrap items-baseline justify-between gap-3 text-lg">{s.rides.length} course{s.rides.length > 1 ? "s" : ""}<span className="font-display text-3xl font-medium tabular-nums">{formatEuros(t.cents)}</span></h2>
          {t.dueCents > 0 && <p className="flex items-baseline justify-between gap-3 border-t border-line pt-3"><span>Courses à régler</span><span className="font-medium tabular-nums">{formatEuros(t.dueCents)}</span></p>}
          {t.unknown > 0 && <p className="rounded-2xl bg-accent-soft p-4 text-sm">{t.unknown > 1 ? `Tu n’as pas dit si ${t.unknown} courses sont réglées.` : "Tu n’as pas dit si une course est réglée."} Le relevé ne dira rien à ce sujet. <Link href="/espace/documents/reglements" className="inline-flex min-h-11 items-center font-semibold underline">Noter les règlements</Link></p>}
          {s.rides.some((r) => !r.invoice) && <p className="text-sm text-muted">Une facture n’est remise au client que si ta société est complète (adresse, SIRET, forme juridique). <Link href="/espace/facturation" className="inline-flex min-h-11 items-center font-semibold text-brand underline">Vérifier ma société</Link></p>}
          <div className="flex flex-wrap gap-3">
            <a href={`${base}/fichier?mois=${month}`} className={btn.primary}>Télécharger le PDF</a>
            <a href={`${base}/fichier?mois=${month}&format=csv`} className={btn.secondary}>Fichier Excel (CSV)</a>
          </div>
        </section>
        {s.rides.length > 0 && <section aria-labelledby="courses" className="grid gap-3"><h2 id="courses" className="text-lg">Courses</h2><ul className={group}>{s.rides.map((r) => <Ride key={r.id} r={r} />)}</ul></section>}
        {s.extras.length > 0 && <section aria-labelledby="factures" className="grid gap-3"><h2 id="factures" className="text-lg">Autres factures</h2>
          <ul className={group}>{s.extras.map((x) => <li key={x.id}><Link href={`/espace/documents/libre/${x.id}`} prefetch={false} className="flex min-h-14 items-center justify-between gap-4 p-4 hover:bg-sunken"><span className="min-w-0 break-words">{x.credit ? "Avoir" : "Facture"} {x.number}</span><span className="shrink-0 tabular-nums">{formatEuros(x.cents)}</span></Link></li>)}</ul>
        </section>}
      </>}
      <p className="text-sm text-muted">Montants TTC. Ce relevé n’est pas une facture. Version de test, aucun paiement réel.</p>
    </main>
  );
}
