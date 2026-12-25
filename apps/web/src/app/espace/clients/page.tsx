import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { isDriverPilot } from "@/lib/pilot-config";
import { PortfolioList, PortfolioMetrics } from "@/components/client-portfolio";
import { getClientPortfolio, parsePortfolioPage } from "@/lib/client-portfolio";
import {parsePortfolioFilters,PORTFOLIO_PERIOD_LABELS} from "@/lib/client-portfolio-filters";
type Query={q?:string;efface?:string;page?:string;periode?:string;tri?:string;compte?:string};
import { listClients } from "@/lib/clients";
import { Chevron, Icon } from "@/components/icons";
import { btn, PageHead } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";

export const metadata: Metadata = { title: "Mes clients" };

const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric" }).format(d);

async function List({ searchParams }: { searchParams: Promise<Query> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0,80) : "";
  const efface = params.efface;
  const page = parsePortfolioPage(params.page);
  const filters=parsePortfolioFilters(params);
  const erased = efface ? (
    <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">Données du client effacées. Ses factures sont gardées pour la comptabilité.</p>
  ) : null;
  let unavailable = false;
  if (isDriverPilot(process.env)) {
    const report = await getClientPortfolio(id,q,page,undefined,filters).catch(()=>null);
    if(report)return <>{erased}<PortfolioMetrics summary={report.summary} period={filters.period}/><PortfolioList data={report} page={page} q={q} filters={filters}/></>;
    unavailable = true;
  }
  const warning = unavailable ? <p role="alert" className="rounded-2xl bg-accent-soft p-4 text-sm">Les indicateurs et les rattachements sont indisponibles. Le répertoire classique reste accessible. Les filtres d’activité et de rattachement ne sont pas appliqués au répertoire classique.</p> : null;
  const clients = await listClients(id,q);
  if (clients.length === 0)
    return (
      <>
      {erased}{warning}
      <p className="rounded-2xl border border-line bg-raised p-5 text-muted">
        {q ? "Aucun client ne correspond à ta recherche." : "Pas encore de client. Ils s'ajoutent tout seuls quand tu crées une course ou qu'un client réserve sur ta page."}
      </p>
      </>
    );
  return (
    <>
    {erased}{warning}
    <ul className="flex flex-col gap-2">
      {clients.map((c) => (
        <li key={c.id} className="flex items-center gap-2 rounded-2xl border border-line bg-raised p-2 pl-4">
          <Link href={`/espace/clients/${c.id}`} className="flex min-h-12 min-w-0 grow flex-col justify-center hover:underline">
            <span className="truncate font-semibold">{c.fullName}{c.company ? ` · ${c.company}` : ""}</span>
            <span className="text-sm text-muted">
              {c.rides === 0 ? "Aucune course" : `${c.rides} course${c.rides > 1 ? "s" : ""}`}
              {c.lastRideAt ? ` · dernière le ${day(c.lastRideAt)}` : ""}
            </span>
          </Link>
          {c.phone && (
            <a href={`tel:${c.phone}`} className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold" aria-label={`Appeler ${c.fullName}`}>
              Appeler
            </a>
          )}
        </li>
      ))}
    </ul>
    </>
  );
}

export default async function ClientsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const params=await searchParams;
  const filters=parsePortfolioFilters(params);
  const pilot=isDriverPilot(process.env);
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <PageHead title="Mes clients" lead="Tes collègues ne les voient jamais." actions={pilot && <Link href="/espace/clients/nouveau" className={btn.primary}><Icon name="plus"/>Ajouter un client</Link>}/>
      <form role="search" className="grid gap-1">
        <div className="relative">
          <label htmlFor="q" className="sr-only">Rechercher un client</label>
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-muted"/>
          <input id="q" name="q" type="search" placeholder="Nom, téléphone, société…" maxLength={80}
            defaultValue={typeof params.q==="string"?params.q.slice(0,80):""}
            className="min-h-12 w-full rounded-xl border border-line bg-raised pl-11 pr-28 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
          <button type="submit" className="absolute right-0.5 top-0.5 min-h-11 rounded-lg px-4 text-sm font-semibold text-brand hover:bg-sunken">Appliquer</button>
        </div>
        {pilot&&<details open={filters.period!=="tout"||filters.account!=="tout"} className="group">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-brand [&::-webkit-details-marker]:hidden">Filtrer et trier<Chevron className="transition-transform group-open:rotate-90"/></summary>
          <div className="grid gap-3 pb-2 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-sm text-muted">Période<select name="periode" defaultValue={filters.period} className="min-h-12 min-w-0 rounded-xl border border-line bg-raised px-3 text-base text-ink">{Object.entries(PORTFOLIO_PERIOD_LABELS).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
          <label className="grid min-w-0 gap-1 text-sm text-muted">Comptes<select name="compte" defaultValue={filters.account} className="min-h-12 min-w-0 rounded-xl border border-line bg-raised px-3 text-base text-ink"><option value="tout">Tous</option><option value="rattaches">Rattachés</option><option value="invites">Invitations en cours</option><option value="crm">Fiches CRM</option></select></label>
          <label className="grid min-w-0 gap-1 text-sm text-muted">Trier par<select name="tri" defaultValue={filters.sort} className="min-h-12 min-w-0 rounded-xl border border-line bg-raised px-3 text-base text-ink"><option value="ca">CA généré</option><option value="commissions">Commissions test</option><option value="courses">Courses terminées</option><option value="nom">Nom</option></select></label>
          </div>
          <Link href="/espace/clients" className={btn.quiet}>Réinitialiser</Link>
        </details>}
      </form>
      <Suspense fallback={<RelaisLoader />}>
        <List searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
