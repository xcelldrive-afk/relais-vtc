import { formatEuros, toParisLocal } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ContactActions } from "@/components/contact-actions";
import { RelaisLoader } from "@/components/relais-mark";
import { RidePaymentChoice } from "@/components/ride-payment";
import { Back, group, PageHead, Row } from "@/components/ui";
import { invoicesReady } from "@/lib/documents/ride-invoice";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { PAYMENT_METHODS } from "@/lib/rides/payment-methods";
import { byMethod, listRidePayments, reminderText, sumLeft, type RidePaymentRow } from "@/lib/rides/payments";
import { siteOrigin } from "@/lib/site-origin";
import { trackingUrl } from "@/lib/tracking";

export const metadata: Metadata = { title: "Règlements de mes courses" };

const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" }).format(d);
const paidDay = (d: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${d}T12:00:00Z`));

function Card({ r, today, children }: { r: RidePaymentRow; today: string; children?: React.ReactNode }) {
  return (
    <li className="min-w-0 px-4 py-2">
      <details>
        <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3">
          <span className="min-w-0"><span className="block break-words font-medium">{r.clientName ?? "Client"}</span><span className="block text-sm text-muted">Course du {day(r.pickupAt)}</span></span>
          <span className="shrink-0 font-medium tabular-nums">{formatEuros(r.leftCents)}</span>
        </summary>
        <div className="grid gap-5 pb-3 pt-2">
          <RidePaymentChoice bookingId={r.id} today={today} waiting={r.noted} />
          {children}
          <Link href={`/espace/courses/${r.id}`} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-brand underline">Voir la course {r.reference}</Link>
        </div>
      </details>
    </li>
  );
}

async function Content() {
  await connection();
  const id = await driverIdOrRedirect(), today = toParisLocal(new Date()).slice(0, 10);
  const { due, toNote, paid } = await listRidePayments(id);
  const [origin, ready] = due.length ? await Promise.all([siteOrigin(), invoicesReady(due.slice(0, 50).map((r) => r.token)).catch(() => new Set<string>())]) : ["", new Set<string>()];
  return (
    <>
      <dl className="grid grid-cols-2 gap-4 rounded-3xl bg-deep p-5 text-sand sm:p-7">
        <div><dt className="text-sm text-mist">À encaisser</dt><dd className="font-display text-3xl font-medium tabular-nums">{formatEuros(sumLeft(due))}</dd></div>
        <div><dt className="text-sm text-mist">Reçu ce mois-ci</dt><dd className="font-display text-3xl font-medium tabular-nums">{formatEuros(sumLeft(paid))}</dd></div>
      </dl>
      {due.length + toNote.length + paid.length === 0 && <p className="rounded-2xl border border-line bg-raised p-5 text-muted">Rien à noter pour l&apos;instant. À la fin d&apos;une course, tu indiqueras ici comment ton client a réglé.</p>}
      {due.length > 0 && <section aria-labelledby="du" className="grid min-w-0 gap-3">
        <h2 id="du" className="text-xl">À encaisser</h2>
        <ul className={group}>{due.map((r) => <Card key={r.id} r={r} today={today}>
          <ContactActions title="Relancer ton client" phone={r.phone} email={r.email} subject={`Règlement de votre course ${r.reference}`} message={reminderText(r, r.token && ready.has(r.token) ? trackingUrl(origin, r.token) : null)} />
        </Card>)}</ul>
      </section>}
      {toNote.length > 0 && <section aria-labelledby="noter" className="grid min-w-0 gap-3">
        <div><h2 id="noter" className="text-xl">À noter</h2><p className="text-sm text-muted">Courses terminées depuis moins de 60 jours, sans réponse de ta part.</p></div>
        <ul className={group}>{toNote.map((r) => <Card key={r.id} r={r} today={today} />)}</ul>
      </section>}
      {paid.length > 0 && <section aria-labelledby="recu" className="grid min-w-0 gap-3">
        <h2 id="recu" className="text-xl">Reçu ce mois-ci</h2>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">{byMethod(paid).map((m) => <div key={m.method}><dt className="text-sm text-muted">{PAYMENT_METHODS[m.method]}</dt><dd className="font-display text-xl font-medium tabular-nums">{formatEuros(m.cents)}</dd></div>)}</dl>
        <div className={group}>{paid.map((r) => <Row key={r.id} href={`/espace/courses/${r.id}`} detail={`${paidDay(r.paidOn!)}, ${PAYMENT_METHODS[r.method ?? "autre"].toLowerCase()}`} end={<span className="shrink-0 tabular-nums">{formatEuros(r.leftCents)}</span>}>{r.clientName ?? "Client"}</Row>)}</div>
      </section>}
      <p className="text-sm text-muted">Toi seul vois ces règlements. C&apos;est un pense-bête : Relais VTC n&apos;encaisse rien et ne relance personne à ta place. Les courses des plateformes et des sociétés d&apos;assistance suivent leur propre circuit.</p>
    </>
  );
}

export default function RidePaymentsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-10 pt-4 sm:px-6">
      <Back href="/espace/documents">Mes documents</Back>
      <PageHead title="Règlements" lead="Qui t’a réglé, et comment." />
      <Suspense fallback={<RelaisLoader />}><Content /></Suspense>
    </main>
  );
}
