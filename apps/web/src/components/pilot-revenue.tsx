import {formatEuros} from "@relais/shared";
import Link from "next/link";
import type {PilotRevenueMonth} from "@/lib/pilot-revenue";
const monthLabel=(m:string)=>new Intl.DateTimeFormat("fr-FR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(m+"-15T12:00:00Z"));
export function PilotRevenuePanel({report}:{report:PilotRevenueMonth[]|null}){
 const cur=report?.at(-1);
 if(!report||!cur)return <section aria-label="Registre de test" role="alert" className="rounded-2xl bg-accent-soft p-4 text-sm">Le relevé des écritures de test est indisponible. Aucun zéro n’est déduit de cette erreur.</section>;
 return <section aria-labelledby="revenue-title" className="grid gap-3">
  <div className="rounded-2xl bg-ink p-4 text-surface">
   <p className="text-xs font-semibold uppercase tracking-wide opacity-80">Pilote · registre de test</p>
   <h2 id="revenue-title" className="mt-1 font-display text-2xl font-bold first-letter:uppercase">{monthLabel(cur.month)}</h2>
   <p className="mt-1 text-sm opacity-90">{cur.driven} course(s) terminée(s) conduites · {cur.sharedOut} confiée(s)</p>
  </div>
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
   <article className="min-w-0 rounded-2xl border border-line bg-raised p-3"><p className="text-sm font-semibold text-muted">Conduite · registre test</p><p className="mt-2 break-words font-display text-xl font-bold tabular-nums">{formatEuros(cur.driverCents)}</p><p className="mt-1 text-xs text-muted">{cur.driverBookings} dossier(s) avec écriture</p></article>
   <article className="min-w-0 rounded-2xl bg-brand-soft p-3"><p className="text-sm font-semibold">Commissions · registre test</p><p className="mt-2 break-words font-display text-xl font-bold tabular-nums">{formatEuros(cur.sharerCents)}</p><p className="mt-1 text-xs text-muted">{cur.sharerBookings} dossier(s) avec écriture</p></article>
   <article className="col-span-2 min-w-0 rounded-2xl border border-line bg-raised p-3 sm:col-span-1"><p className="text-sm font-semibold text-muted">Factures test TTC</p><p className="mt-2 break-words font-display text-xl font-bold tabular-nums">{formatEuros(cur.invoiceCents)}</p><p className="mt-1 text-xs text-muted">{cur.invoiceCount} document(s) émis</p></article>
  </div>
  <p className="text-sm text-muted">Aucun encaissement réel confirmé. Les écritures et les factures sont des indicateurs distincts, à ne pas additionner. Les courses et écritures sont ventilées par date de prise en charge prévue ; les factures par mois d’émission, en heure de Paris.</p>
  <Link href="/espace/chiffres/export" prefetch={false} className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 text-center font-bold text-brand-ink">Télécharger le relevé test CSV · 12 mois</Link>
  <p className="text-xs text-muted">Récapitulatif informatif, non comptable et sans données clients. Un dossier sans écriture de commission n’indique pas un versement à zéro.</p>
  <details className="rounded-2xl border border-line bg-raised px-3">
   <summary className="min-h-12 cursor-pointer content-center font-semibold">Comparer les 12 derniers mois</summary>
   <ul className="grid gap-2 pb-3">{[...report].reverse().map(m=><li key={m.month} className="grid gap-2 rounded-xl border border-line p-3">
    <div className="flex flex-wrap items-baseline justify-between gap-1"><h3 className="font-semibold first-letter:uppercase">{monthLabel(m.month)}</h3><span className="text-xs text-muted">{m.driven} conduites · {m.sharedOut} confiées</span></div>
    <dl className="grid gap-2 sm:grid-cols-3">
      <div><dt className="text-xs text-muted">Conduite test ({m.driverBookings})</dt><dd className="font-semibold tabular-nums">{formatEuros(m.driverCents)}</dd></div>
      <div><dt className="text-xs text-muted">Commission test ({m.sharerBookings})</dt><dd className="font-semibold tabular-nums">{formatEuros(m.sharerCents)}</dd></div>
      <div><dt className="text-xs text-muted">Factures test ({m.invoiceCount})</dt><dd className="font-semibold tabular-nums">{formatEuros(m.invoiceCents)}</dd></div>
    </dl>
   </li>)}</ul>
  </details>
 </section>;
}
