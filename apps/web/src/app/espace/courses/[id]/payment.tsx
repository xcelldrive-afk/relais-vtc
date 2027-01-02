import { formatEuros, toParisLocal } from "@relais/shared";
import Link from "next/link";
import { RidePaymentChoice, RidePaymentUndo } from "@/components/ride-payment";
import { btn } from "@/components/ui";
import { PAYMENT_METHODS } from "@/lib/rides/payment-methods";
import type { RidePayment } from "@/lib/rides/payments";

const day = (d: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

/** Le client a-t-il réglé ? Demandé au détenteur une fois la course finie. */
export function RidePaymentPanel({ bookingId, payment }: { bookingId: string; payment: RidePayment }) {
  if (payment.leftCents === 0) return <p className="rounded-2xl border border-line bg-raised p-4">Course déjà réglée en ligne (test). Il ne reste rien à encaisser.</p>;
  const waiting = payment.noted && !payment.paidOn;
  return (
    <section aria-labelledby="reglement" className={`grid gap-3 rounded-2xl border bg-raised p-4 ${waiting ? "border-accent" : "border-line"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="reglement" className="text-lg">{payment.paidOn ? "Client à jour" : waiting ? "À encaisser" : "Ton client a réglé ?"}</h2>
        <strong className="font-display text-xl font-medium tabular-nums">{formatEuros(payment.leftCents)}</strong>
      </div>
      {payment.paidOn ? <>
        <p className="text-muted">Réglé le {day(payment.paidOn)}, {PAYMENT_METHODS[payment.method ?? "autre"].toLowerCase()}.</p>
        <RidePaymentUndo bookingId={bookingId} />
      </> : <>
        {waiting && <p className="text-sm text-muted">Note le règlement dès que tu le reçois.</p>}
        <RidePaymentChoice bookingId={bookingId} today={toParisLocal(new Date()).slice(0, 10)} waiting={waiting} />
        {waiting && <Link href="/espace/documents/reglements" className={btn.quiet}>Relancer mon client</Link>}
      </>}
    </section>
  );
}
