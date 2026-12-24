import { formatEuros } from "@relais/shared";
import Link from "next/link";
import type { getClientPortfolio } from "@/lib/client-portfolio";
import type { LinkStatus } from "@/lib/client-links";
import { DEFAULT_PORTFOLIO_FILTERS,PORTFOLIO_PERIOD_LABELS,portfolioHref,type PortfolioFilters,type PortfolioPeriod } from "@/lib/client-portfolio-filters";
const LABELS:Record<LinkStatus,string>={linked:"Compte rattaché",invited:"Invitation en cours",unlinked:"Fiche CRM",no_email:"Fiche CRM · sans contact",no_contact:"Fiche CRM · sans contact"};
type Portfolio=Awaited<ReturnType<typeof getClientPortfolio>>;
export function PortfolioMetrics({summary,detail=false,period="tout"}:{summary:Portfolio["summary"];detail?:boolean;period?:PortfolioPeriod}){
  return <section aria-label="Indicateurs commerciaux" className="grid gap-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-display text-xl font-bold">{detail?"Activité de ce client":"Activité du portefeuille"}</h2><span className="rounded-full bg-sunken px-3 py-1 text-xs font-semibold">{PORTFOLIO_PERIOD_LABELS[period]}</span></div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {!detail&&<div className="rounded-2xl bg-ink p-4 text-surface"><p className="text-sm opacity-90">Clients du répertoire</p><p className="mt-1 font-display text-2xl font-bold tabular-nums">{summary.clients}</p></div>}
      <div className="rounded-2xl border border-line bg-raised p-4"><p className="text-sm text-muted">Courses terminées</p><p className="mt-1 font-display text-2xl font-bold tabular-nums">{summary.completed}</p></div>
      <div className="rounded-2xl border border-line bg-raised p-4"><p className="text-sm text-muted">CA généré TTC</p><p className="mt-1 font-display text-xl font-bold tabular-nums">{formatEuros(summary.grossCents)}</p></div>
      <div className="rounded-2xl bg-brand-soft p-4 text-ink"><p className="text-sm">Commissions calculées</p><p className="mt-1 font-display text-xl font-bold tabular-nums">{formatEuros(summary.commissionCents)}</p><span className="text-xs">Simulation uniquement</span></div>
    </div>
    <p className="text-xs text-muted">{detail?"Les indicateurs couvrent toutes les courses de ce client.":"Les indicateurs couvrent tous les clients du portefeuille, indépendamment de la recherche et du filtre de compte."} Les trajets terminés sont sélectionnés selon les dates de prise en charge prévues, y compris les courses confiées à un collègue. Le CA généré est le prix TTC total, pas le revenu net ni un encaissement confirmé. Les commissions proviennent du registre de test ; aucun versement réel n’est attesté.</p>
  </section>;
}
export function PortfolioList({data,page,q,filters=DEFAULT_PORTFOLIO_FILTERS}:{data:Portfolio;page:number;q:string;filters?:PortfolioFilters}){
  const count=Math.ceil(data.matched/50);
  const href=(n:number)=>portfolioHref(q,n,filters);
  return <section className="grid gap-3">
    <div className="flex items-center justify-between gap-2"><h2 className="font-display text-xl font-bold">Mon répertoire</h2><span className="text-sm text-muted">{data.matched} fiche(s)</span></div>
    {data.items.length===0?<p className="rounded-2xl bg-raised p-4 text-muted">{data.matched?"Aucune fiche sur cette page.":q||filters.account!=="tout"?"Aucun résultat pour ces filtres.":"Ajoute ton premier client."}</p>:
      <ul className="grid gap-2">{data.items.map(c=><li key={c.id} className="rounded-2xl border border-line bg-raised">
        <Link href={`/espace/clients/${c.id}`} className="grid gap-3 p-4 hover:bg-sunken sm:grid-cols-[1.4fr_1fr_1fr] sm:items-center">
          <div className="min-w-0"><span className="block break-words font-bold">{c.fullName}{c.company?` · ${c.company}`:""}</span><span className={`mt-1 inline-block rounded-full px-2 py-1 text-xs font-semibold ${c.linkStatus==="linked"?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>{LABELS[c.linkStatus]}</span><p className="mt-1 text-xs text-muted">{c.completed} course(s) terminée(s)</p></div>
          <div className="grid grid-cols-2 gap-3 sm:contents"><div><p className="text-xs text-muted">CA généré TTC</p><p className="font-semibold tabular-nums">{formatEuros(c.grossCents)}</p></div><div><p className="text-xs text-muted">Commission test</p><p className="font-bold text-brand tabular-nums">{formatEuros(c.commissionCents)}</p></div></div>
        </Link>
      </li>)}</ul>}
    {(page>1||page<count)&&<nav aria-label="Pages du répertoire" className="flex flex-wrap items-center justify-between gap-2">
      {page>1?<Link href={href(page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">Précédente</Link>:<span/>}
      <p className="text-sm text-muted">Page {page} / {Math.max(1,count)}</p>
      {page<count&&<Link href={href(page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">Suivante</Link>}
    </nav>}
  </section>;
}
