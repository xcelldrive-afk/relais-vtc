import { formatEuros, noShowDueCents, OPTION_LABELS, waitLabel, type OptionKind } from "@relais/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicQuote, type PublicQuote } from "@/lib/quotes/quotes";
import { getPublicNoShowBp, getPublicNoShowWait } from "@/lib/rides/no-show";
import { getPublicWaiting, waitingRule } from "@/lib/rides/waiting";
import { acceptQuoteAction } from "./actions";

// Le lien contient le jeton du devis : rien d'indexé, aucune adresse transmise aux sites suivants.
export const metadata: Metadata = { title: "Votre devis", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const VEHICLES: Record<string, string> = { berline: "Berline", van: "Van", premium: "Premium", electrique: "Électrique" };
const day = (d: Date) => {
  const s = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const time = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(d);
const stamp = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);

function Trip({ q }: { q: PublicQuote }) {
  const options = Object.entries(q.options) as [OptionKind, number][];
  const chip = "rounded-lg bg-sunken px-2.5 py-1.5";
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <div className="flex gap-3">
        <span className="w-16 shrink-0 text-sm text-muted">Départ</span>
        <span>
          <strong>{q.pickupAddress}</strong>
          <br />
          <span className="text-sm text-muted">
            {day(q.pickupAt)} à {time(q.pickupAt)}
          </span>
        </span>
      </div>
      <div className="flex gap-3">
        <span className="w-16 shrink-0 text-sm text-muted">Arrivée</span>
        <strong>{q.dropoffAddress}</strong>
      </div>
      <div className="flex flex-wrap gap-1.5 text-sm">
        <span className={chip}>{VEHICLES[q.vehicleCategory] ?? q.vehicleCategory}</span>
        <span className={chip}>
          {q.passengers} passager{q.passengers > 1 ? "s" : ""}
        </span>
        <span className={chip}>
          {q.luggage} bagage{q.luggage > 1 ? "s" : ""}
        </span>
        {options.map(([k, n]) => (
          <span key={k} className={chip}>
            {n > 1 ? `${OPTION_LABELS[k]} × ${n}` : OPTION_LABELS[k]}
          </span>
        ))}
      </div>
      <div className="flex items-baseline justify-between border-t border-hairline pt-3">
        <span className="text-sm text-muted">Prix fixe, TTC</span>
        <span className="font-display text-3xl font-bold tabular-nums">{formatEuros(q.totalCents)}</span>
      </div>
    </section>
  );
}

function Contact({ q }: { q: PublicQuote }) {
  if (!q.driverPhone) return null;
  return (
    <a href={`tel:${q.driverPhone}`} className="flex min-h-11 items-center justify-center text-sm font-semibold text-brand">
      Une question ? Appeler votre chauffeur
    </a>
  );
}

export default async function QuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const q = await getPublicQuote(token);
  if (!q) notFound();
  const [noShowBp, waitMin, wait] = q.state === "open" || q.state === "accepted" ? await Promise.all([getPublicNoShowBp(token), getPublicNoShowWait(token), getPublicWaiting(token)]) : [null, 0, null];

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-10">
      <header className="flex flex-col gap-1 rounded-2xl bg-deep p-5 text-surface">
        <p className="text-xs font-semibold text-brand-soft">{q.company} · chauffeur privé</p>
        <h1 className="font-display text-2xl font-bold">{q.state === "accepted" ? "Réservation confirmée" : "Votre devis"}</h1>
        {q.state === "open" && <p className="text-sm opacity-80">Valable jusqu&apos;au {stamp(q.expiresAt)}</p>}
      </header>

      {q.state === "accepted" && q.acceptedAt && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4">
          Merci{q.clientName ? ` ${q.clientName}` : ""}. Vous avez accepté ce devis le {stamp(q.acceptedAt)}.
          {q.reservationNumber && (
            <>
              {" "}
              Votre bon de réservation : <strong>{q.reservationNumber}</strong>.
            </>
          )}
        </p>
      )}
      {(q.state === "expired" || q.state === "revoked") && (
        <p role="status" className="rounded-2xl bg-accent-soft p-4">
          Ce devis n&apos;est plus valable. Contactez votre chauffeur pour en recevoir un nouveau.
        </p>
      )}

      <Trip q={q} />
      {noShowBp !== null && <p className="rounded-2xl border border-line bg-raised p-4 text-sm">{waitMin > 0 && <>Votre chauffeur vous attend {waitLabel(waitMin)} après l&apos;heure prévue. </>}{wait && <>Attente : {waitingRule(wait.sliceCents)}. </>}En cas d&apos;absence, {noShowBp / 100} % du prix reste dû, soit {formatEuros(noShowDueCents(q.totalCents, noShowBp))}.</p>}

      {q.state === "open" && (
        <>
          <p className="rounded-2xl border border-line bg-raised p-4 text-sm">Paiement : directement à votre chauffeur.</p>
          <form action={acceptQuoteAction}>
            <input type="hidden" name="token" value={token} />
            <button type="submit" className="min-h-14 w-full rounded-2xl bg-brand px-4 text-base font-bold text-brand-ink">
              Accepter le devis
            </button>
          </form>
          <p className="text-center text-xs text-muted">En acceptant, votre réservation est confirmée et vous recevez votre numéro de bon de réservation.</p>
        </>
      )}
      <Contact q={q} />
    </main>
  );
}
