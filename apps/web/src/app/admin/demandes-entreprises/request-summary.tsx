import React from "react";

type Summary = {
  company: string; center: string; pickup: string; dropoff: string;
  date: string; passengers: number; seen: boolean; past: boolean;
  quote?: { amount: number; expires: string; published?: boolean; response?: "proceed" | "decline" | null } | null;
};

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
function dateLabel(date: string) {
  return `${date.slice(0,10).split("-").reverse().join("/")} à ${date.slice(11)}`;
}

export function RequestSummary({ request: d, nowParis }: { request: Summary; nowParis: string }) {
  const quote = d.quote;
  const expired = !!quote?.published && quote.expires <= nowParis;
  const status = d.past ? "Départ passé" : quote?.response === "proceed" ? "Poursuite demandée"
    : quote?.response === "decline" ? "Devis décliné" : expired ? "Devis expiré" : quote?.published ? "Réponse attendue"
      : quote ? "Brouillon à valider" : "À chiffrer";
  return <>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-muted">Centre · {d.center}</p>
        <h3 className="mt-1 break-words text-xl font-bold">{d.company}</h3>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!d.seen && <span className="rounded-full border border-line bg-raised px-2.5 py-1 text-xs font-bold">À lire</span>}
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${d.past || quote?.response === "decline" ? "bg-sunken text-ink" : expired ? "bg-accent-soft text-ink" : "bg-brand-soft text-brand"}`}>{status}</span>
      </div>
    </header>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="min-w-0 rounded-2xl bg-sunken p-4">
        <dl className="relative grid gap-3 border-l-2 border-brand/30 pl-4">
          {[["Départ",d.pickup],["Arrivée",d.dropoff]].map(([label,address]) => <div key={label}>
            <dt className="text-xs font-semibold text-muted">{label}</dt>
            <dd className="break-words font-bold">{address}</dd>
          </div>)}
        </dl>
        <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
          <time dateTime={d.date}>{dateLabel(d.date)}</time> (Paris) · {d.passengers} passager{d.passengers > 1 ? "s" : ""}
        </p>
      </div>
      {quote ? <div className="min-w-0 rounded-2xl border border-line bg-raised p-4">
        <p className="text-sm font-semibold text-muted">{quote.published ? "Devis présenté" : "Brouillon interne"}</p>
        <p className="mt-1 font-display text-2xl font-bold tabular-nums">{euro.format(quote.amount/100)} <span className="text-xs text-muted">TTC</span></p>
        <p className="mt-2 text-sm text-muted">Échéance : <time dateTime={quote.expires}>{dateLabel(quote.expires)}</time> (Paris)</p>
        {expired && (status !== "Devis expiré" || quote.response === "proceed") && <p className="mt-2 text-sm font-bold">Devis expiré{quote.response === "proceed" && !d.past ? " : vérifier les conditions avant de poursuivre." : "."}</p>}
      </div> : null}
    </div>
  </>;
}
