import { formatEuros } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { listMonthDocuments, parseMonth, shiftMonth, type DocumentRow, type Totals } from "@/lib/documents/list";

export const metadata: Metadata = { title: "Mes documents" };

const KIND: Record<DocumentRow["kind"], string> = {
  facture: "Facture", bon_reservation: "Bon de réservation", bon_commande: "Bon de commande", devis: "Devis",
};
const monthLabel = (m: string) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short" }).format(d);

function TotalsCard({ title, t }: { title: string; t: Totals }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-raised p-4">
      <p className="text-sm text-muted">{title} · {t.count} facture{t.count > 1 ? "s" : ""}</p>
      <p className="font-display text-2xl font-bold tabular-nums">{formatEuros(t.ttcCents)} <span className="text-sm font-normal text-muted">TTC</span></p>
      <p className="text-sm text-muted tabular-nums">HT {formatEuros(t.htCents)} · TVA {formatEuros(t.vatCents)}</p>
    </div>
  );
}

function DocList({ docs }: { docs: DocumentRow[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {docs.map((d) => (
        <li key={d.id} className="flex items-center gap-2 rounded-2xl bg-raised p-2 pl-4">
          <Link href={`/espace/courses/${d.bookingId}`} className="flex min-h-12 min-w-0 grow flex-col justify-center hover:underline">
            <span className="truncate font-semibold">{d.title ?? KIND[d.kind]} · {d.number}</span>
            <span className="truncate text-sm text-muted">{day(d.issuedAt)} · {d.counterpart} · {d.bookingReference}</span>
          </Link>
          {d.ttcCents !== null && <span className="font-semibold tabular-nums">{formatEuros(d.ttcCents)}</span>}
          <a href={`/espace/documents/${d.id}/pdf`} className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold">PDF</a>
        </li>
      ))}
    </ul>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const month = parseMonth((await searchParams).mois);
  const current = parseMonth(undefined);
  const m = await listMonthDocuments(id, month);
  const anyTest = [...m.issued, ...m.received].some((d) => d.testMode);
  return (
    <>
      <nav aria-label="Choisir le mois" className="flex items-center justify-between gap-2">
        <Link href={`/espace/documents?mois=${shiftMonth(month, -1)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">← Précédent</Link>
        <h2 className="font-display text-xl font-bold first-letter:uppercase">{monthLabel(month)}</h2>
        {month < current ? (
          <Link href={`/espace/documents?mois=${shiftMonth(month, 1)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Suivant →</Link>
        ) : (
          <span className="min-w-24" />
        )}
      </nav>
      {anyTest && (
        <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm">
          Documents en mode test : les paiements réels ne sont pas encore ouverts. Ne les transmets pas comme pièces comptables définitives.
        </p>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <TotalsCard title="Factures émises" t={m.totals} />
        <TotalsCard title="Factures reçues (sous-traitance)" t={m.receivedTotals} />
      </div>
      <a href={`/espace/documents/export?mois=${month}`} className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
        Exporter pour mon comptable (CSV)
      </a>
      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-bold">Émis</h2>
        {m.issued.length === 0 ? <p className="rounded-2xl bg-raised p-4 text-muted">Aucun document émis ce mois-ci.</p> : <DocList docs={m.issued} />}
      </section>
      {m.received.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-bold">Reçus</h2>
          <DocList docs={m.received} />
        </section>
      )}
    </>
  );
}

export default function DocumentsPage({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Mes documents</h1>
      <p className="text-muted">Tes factures et bons du mois, et les factures de tes collègues pour les courses que tu leur as confiées.</p>
      <Suspense fallback={<RelaisLoader />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
