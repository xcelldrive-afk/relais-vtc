import { formatEuros } from "@relais/shared";
import Link from "next/link";
import { Chevron } from "./icons";
import { group } from "./ui";
import type { getClientPortfolio } from "@/lib/client-portfolio";
import type { LinkStatus } from "@/lib/client-links";
import { DEFAULT_PORTFOLIO_FILTERS,PORTFOLIO_PERIOD_LABELS,portfolioHref,type PortfolioFilters,type PortfolioPeriod } from "@/lib/client-portfolio-filters";
const LABELS:Record<LinkStatus,string>={linked:"Compte rattaché",invited:"Invitation en cours",unlinked:"Fiche CRM",no_email:"Fiche CRM · sans contact",no_contact:"Fiche CRM · sans contact"};
type Portfolio=Awaited<ReturnType<typeof getClientPortfolio>>;
const figure="mt-0.5 font-display text-2xl font-medium tabular-nums";
export function PortfolioMetrics({summary,detail=false,period="tout"}:{summary:Portfolio["summary"];detail?:boolean;period?:PortfolioPeriod}){
  return <section aria-label="Indicateurs commerciaux" className="grid gap-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-display text-xl font-bold">{detail?"Activité de ce client":"Activité du portefeuille"}</h2><span className="text-sm text-muted">{PORTFOLIO_PERIOD_LABELS[period]}</span></div>
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-5 sm:flex sm:flex-wrap sm:gap-x-12">
      {!detail&&<div><dt className="text-sm text-muted">Clients</dt><dd className={figure}>{summary.clients}</dd></div>}
      <div><dt className="text-sm text-muted">Courses terminées</dt><dd className={figure}>{summary.completed}</dd></div>
      <div><dt className="text-sm text-muted">CA généré TTC</dt><dd className={figure}>{formatEuros(summary.grossCents)}</dd></div>
      <div><dt className="text-sm text-muted">Commissions (simulation)</dt><dd className={figure}>{formatEuros(summary.commissionCents)}</dd></div>
    </dl>
    <details className="text-sm text-muted"><summary className="min-h-11 w-fit cursor-pointer content-center font-medium text-ink">Comment lire ces chiffres</summary><p>{detail?"Les indicateurs couvrent toutes les courses de ce client.":"Les indicateurs couvrent tous les clients du portefeuille, indépendamment de la recherche et du filtre de compte."} Les trajets terminés sont sélectionnés selon les dates de prise en charge prévues, y compris les courses confiées à un collègue. Le CA généré est le prix TTC total, pas le revenu net ni un encaissement confirmé. Les commissions proviennent du registre de test ; aucun versement réel n’est attesté.</p></details>
  </section>;
}
export function PortfolioList({data,page,q,filters=DEFAULT_PORTFOLIO_FILTERS}:{data:Portfolio;page:number;q:string;filters?:PortfolioFilters}){
  const count=Math.ceil(data.matched/50);
  const href=(n:number)=>portfolioHref(q,n,filters);
  return <section className="grid gap-3">
    <div className="flex items-center justify-between gap-2"><h2 className="font-display text-xl font-bold">Mon répertoire</h2><span className="text-sm text-muted">{data.matched} {data.matched>1?"fiches":"fiche"}</span></div>
    {data.items.length===0?<p className="rounded-2xl border border-line bg-raised p-4 text-muted">{data.matched?"Aucune fiche sur cette page.":q||filters.account!=="tout"?"Aucun résultat pour ces filtres.":"Ajoute ton premier client."}</p>:
      <ul className={group}>{data.items.map(c=><li key={c.id}>
        <Link href={`/espace/clients/${c.id}`} className="relais-action flex items-center gap-4 px-4 py-3.5 hover:bg-sunken">
          <div className="min-w-0 flex-1"><span className="block break-words font-medium">{c.fullName}</span>{c.company&&<span className="block break-words text-sm text-muted">{c.company}</span>}<span className={`mt-0.5 block text-sm ${c.linkStatus==="linked"?"text-brand":"text-muted"}`}>{LABELS[c.linkStatus]}</span></div>
          <div className="shrink-0 text-right"><p className="font-medium tabular-nums"><span className="sr-only">CA généré TTC : </span>{formatEuros(c.grossCents)}</p><p className="text-sm text-muted">{c.completed} {c.completed>1?"courses":"course"}</p>{c.commissionCents>0&&<p className="text-sm text-brand tabular-nums">{formatEuros(c.commissionCents)} de commission</p>}</div>
          <Chevron/>
        </Link>
      </li>)}</ul>}
    {(page>1||page<count)&&<nav aria-label="Pages du répertoire" className="flex flex-wrap items-center justify-between gap-2">
      {page>1?<Link href={href(page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">Précédente</Link>:<span/>}
      <p className="text-sm text-muted">Page {page} / {Math.max(1,count)}</p>
      {page<count&&<Link href={href(page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">Suivante</Link>}
    </nav>}
  </section>;
}
