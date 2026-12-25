import {formatEuros} from "@relais/shared";
import Link from "next/link";
import { btn } from "./ui";
import type {PilotRevenueMonth} from "@/lib/pilot-revenue";
const monthLabel=(m:string)=>new Intl.DateTimeFormat("fr-FR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(m+"-15T12:00:00Z"));
const count=(n:number,one:string,many:string)=>`${n} ${n>1?many:one}`;
const figure="font-display text-2xl font-medium tabular-nums";
export function PilotRevenuePanel({report}:{report:PilotRevenueMonth[]|null}){
 const cur=report?.at(-1);
 if(!report||!cur)return <section aria-label="Registre de test" role="alert" className="rounded-2xl bg-accent-soft p-4 text-sm">Le relevé des écritures de test est indisponible. Aucun zéro n’est déduit de cette erreur.</section>;
 return <section aria-labelledby="revenue-title" className="grid gap-3">
  <div><h2 id="revenue-title" className="text-xl first-letter:uppercase">{monthLabel(cur.month)}</h2><p className="text-sm text-muted">{count(cur.driven,"course conduite","courses conduites")}, {count(cur.sharedOut,"confiée","confiées")}</p></div>
  <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-5 sm:grid-cols-3">
   <div className="col-span-2 sm:col-span-1"><dt className="text-sm text-muted">Factures test TTC</dt><dd><span className="font-display text-4xl font-medium tabular-nums sm:text-3xl">{formatEuros(cur.invoiceCents)}</span><span className="block text-xs text-muted">{count(cur.invoiceCount,"facture émise","factures émises")}</span></dd></div>
   <div><dt className="text-sm text-muted">Conduite, registre test</dt><dd><span className={figure}>{formatEuros(cur.driverCents)}</span><span className="block text-xs text-muted">{count(cur.driverBookings,"course","courses")}</span></dd></div>
   <div><dt className="text-sm text-muted">Commissions, registre test</dt><dd><span className={figure}>{formatEuros(cur.sharerCents)}</span><span className="block text-xs text-muted">{count(cur.sharerBookings,"course","courses")}</span></dd></div>
  </dl>
  <p className="text-sm text-muted">Aucun encaissement réel confirmé. Ces trois montants ne s’additionnent pas.</p>
  <Link href="/espace/chiffres/export" prefetch={false} className={btn.secondary}>Télécharger 12 mois (CSV de test)</Link>
  <details className="text-sm text-muted"><summary className="min-h-11 w-fit cursor-pointer content-center font-medium text-ink">Comment lire ces chiffres</summary><p>Les courses et les écritures sont classées par date de prise en charge prévue, les factures par mois d’émission, en heure de Paris. Ce relevé est informatif, non comptable et sans données clients. Un dossier sans écriture de commission n’indique pas un versement à zéro.</p></details>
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
