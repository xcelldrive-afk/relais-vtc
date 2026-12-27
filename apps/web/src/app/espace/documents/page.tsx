import { formatEuros } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { btn, group, MonthNav, PageHead, Row, SectionHead } from "@/components/ui";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { listFreeDocuments, type FreeSummary } from "@/lib/documents/free";
import { FREE_KIND, FREE_STATE, FREE_TONE, isPending } from "@/lib/documents/free-labels";
import { listRidePayments, sumLeft } from "@/lib/rides/payments";
import { listMonthDocuments, parseMonth, shiftMonth, type DocumentRow, type Totals } from "@/lib/documents/list";

export const metadata: Metadata = { title: "Mes documents" };

const KIND: Record<DocumentRow["kind"], string> = {
  facture: "Facture", bon_reservation: "Bon de réservation", bon_commande: "Bon de commande", devis: "Devis", avoir: "Avoir",
};
const monthLabel = (m: string) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short" }).format(d);

function Total({ title, t }: { title: string; t: Totals }) {
  return (
    <div>
      <dt className="text-sm text-muted">{title}</dt>
      <dd>
        <span className="font-display text-2xl font-medium tabular-nums">{formatEuros(t.ttcCents)}</span> <span className="text-sm text-muted">TTC</span>
        <span className="block text-sm text-muted tabular-nums">{t.count} facture{t.count > 1 ? "s" : ""}, HT {formatEuros(t.htCents)}, TVA {formatEuros(t.vatCents)}</span>
      </dd>
    </div>
  );
}

function DocList({ docs }: { docs: DocumentRow[] }) {
  return (
    <ul className={group}>
      {docs.map((d) => (
        <li key={d.id} className="flex min-w-0 items-center gap-3 py-2 pl-4 pr-2">
          <Link href={d.href} className="min-w-0 grow py-1.5">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words font-medium">{d.counterpart || (d.title ?? KIND[d.kind])}</span>
              {d.ttcCents !== null && <span className="shrink-0 font-medium tabular-nums">{formatEuros(d.ttcCents)}</span>}
            </span>
            <span className="block break-words text-sm text-muted">{d.title ?? KIND[d.kind]}, {day(d.issuedAt)}</span>
            <span className="block break-words text-xs text-muted">{d.number}{d.bookingReference && `, course ${d.bookingReference}`}</span>
          </Link>
          <a href={d.pdf} aria-label={`Télécharger ${d.title ?? KIND[d.kind]} ${d.number} en PDF`}
            className="grid min-h-11 min-w-12 place-items-center rounded-xl text-sm font-semibold text-brand hover:bg-sunken">PDF</a>
        </li>
      ))}
    </ul>
  );
}

/** Ce qui attend : brouillons, devis sans réponse, factures à encaisser. Tous mois confondus. */
function Pending({ items }: { items: FreeSummary[] }) {
  if (items.length === 0) return null;
  const due = items.filter((i) => i.state === "impayee" || i.state === "retard").reduce((s, i) => s + i.doc.ttcCents, 0);
  return (
    <section aria-labelledby="a-suivre" className="flex flex-col gap-2">
      <SectionHead id="a-suivre" title="À suivre" />
      {due > 0 && <p className="text-sm text-muted"><span className="font-medium tabular-nums text-ink">{formatEuros(due)}</span> à encaisser</p>}
      <div className={group}>
        {items.map(({ doc, state }) => (
          <Row key={doc.id} href={`/espace/documents/libre/${doc.id}`} detail={`${FREE_KIND[doc.kind]}${doc.number ? ` ${doc.number}` : ""}, ${formatEuros(doc.ttcCents)}`}
            end={<span className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium ${FREE_TONE[state]}`}>{FREE_STATE[state]}</span>}>{doc.clientName}</Row>
        ))}
      </div>
    </section>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const month = parseMonth((await searchParams).mois);
  const current = parseMonth(undefined);
  const [m, free, rides] = await Promise.all([listMonthDocuments(id, month), listFreeDocuments(id), listRidePayments(id).catch(() => null)]);
  const owed = rides ? sumLeft(rides.due) : 0, unanswered = rides?.toNote.length ?? 0;
  const anyTest = [...m.issued, ...m.received].some((d) => d.testMode);
  return (
    <>
      <Pending items={free.filter((f) => isPending(f.state))} />
      <nav aria-label="Règlements" className={group}><Row href="/espace/documents/reglements" detail={owed > 0 ? `${formatEuros(owed)} à encaisser` : unanswered > 0 ? `${unanswered} course${unanswered > 1 ? "s" : ""} à noter` : "Espèces, carte, virement"}>Règlements de mes courses</Row></nav>
      <MonthNav label={monthLabel(month)} previous={`/espace/documents?mois=${shiftMonth(month, -1)}`}
        next={month < current ? `/espace/documents?mois=${shiftMonth(month, 1)}` : undefined} />
      {anyTest && (
        <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm">
          Documents en mode test : les paiements réels ne sont pas encore ouverts. Ne les transmets pas comme pièces comptables définitives.
        </p>
      )}
      <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Total title="Factures émises" t={m.totals} />
        {m.receivedTotals.count > 0 && <Total title="Factures reçues (sous-traitance)" t={m.receivedTotals} />}
      </dl>
      <a href={`/espace/documents/export?mois=${month}`} className={btn.secondary}>
        Exporter pour mon comptable (CSV)
      </a>
      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-bold">Émis</h2>
        {m.issued.length === 0 ? <p className="rounded-2xl border border-line bg-raised p-4 text-muted">Aucun document émis ce mois-ci.</p> : <DocList docs={m.issued} />}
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
      <PageHead title="Mes documents" lead="Tes devis, factures et bons, à l’en-tête de ta société."
        actions={<><Link href="/espace/documents/nouveau?type=devis" className={btn.primary}>Nouveau devis</Link><Link href="/espace/documents/nouveau?type=facture" className={btn.secondary}>Nouvelle facture</Link></>} />
      <Suspense fallback={<RelaisLoader />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
