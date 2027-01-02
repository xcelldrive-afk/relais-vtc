import React from "react";
import { RouteLine } from "@/components/ui";
import { STATUS_LABELS } from "@/lib/booking-labels";

type Summary = {
  company: string; center: string; pickup: string; dropoff: string;
  date: string; passengers: number; seen: boolean; past: boolean; traveller?: string | null;
  booking?: { reference: string; status: string } | null;
  quote?: { amount: number; expires: string; published?: boolean; response?: "proceed" | "decline" | null } | null;
};

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
function dateLabel(date: string) {
  return `${date.slice(0,10).split("-").reverse().join("/")} à ${date.slice(11)}`;
}

export function RequestSummary({ request: d, nowParis }: { request: Summary; nowParis: string }) {
  const quote = d.quote;
  const expired = !d.booking && !!quote?.published && quote.expires <= nowParis;
  const status = d.booking ? `Course ${(STATUS_LABELS[d.booking.status] ?? "créée").toLowerCase()}` : d.past ? "Départ passé" : quote?.response === "proceed" ? "Poursuite demandée"
    : quote?.response === "decline" ? "Devis décliné" : expired ? "Devis expiré" : quote?.published ? "Réponse attendue"
      : quote ? "Brouillon à valider" : "À chiffrer";
  return <>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-muted">Centre de coûts {d.center}</p>
        <h3 className="mt-1 break-words text-xl font-bold">{d.company}</h3>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!d.seen && <span className="rounded-full border border-line bg-raised px-2.5 py-1 text-xs font-bold">À lire</span>}
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${d.past || quote?.response === "decline" ? "bg-sunken text-ink" : expired ? "bg-accent-soft text-ink" : "bg-brand-soft text-brand"}`}>{status}</span>
      </div>
    </header>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <RouteLine from={d.pickup} to={d.dropoff} />
        <p className="mt-3 text-sm text-muted">
          <time dateTime={d.date}>{dateLabel(d.date)}</time> (Paris) · {d.passengers} passager{d.passengers > 1 ? "s" : ""}
        </p>
        {(d.traveller || quote?.response === "proceed") && <p className="mt-1 break-words text-sm">{d.traveller ? `Voyageur : ${d.traveller}` : "Voyageur à renseigner par la société"}</p>}
      </div>
      {quote ? <div className="min-w-0 border-t border-hairline pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
        <p className="text-sm font-semibold text-muted">{quote.published ? "Devis présenté" : "Brouillon interne"}</p>
        <p className="mt-1 font-display text-2xl font-bold tabular-nums">{euro.format(quote.amount/100)} <span className="text-xs text-muted">TTC</span></p>
        <p className="mt-2 text-sm text-muted">Échéance : <time dateTime={quote.expires}>{dateLabel(quote.expires)}</time> (Paris)</p>
        {expired && (status !== "Devis expiré" || quote.response === "proceed") && <p className="mt-2 text-sm font-bold">Devis expiré{quote.response === "proceed" && !d.past ? " : vérifier les conditions avant de poursuivre." : "."}</p>}
      </div> : null}
    </div>
  </>;
}
