import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { isDriverPilot } from "@/lib/pilot-config";
import { PortfolioList, PortfolioMetrics } from "@/components/client-portfolio";
import { getClientPortfolio, parsePortfolioPage } from "@/lib/client-portfolio";
import { listClients } from "@/lib/clients";
import { driverIdOrRedirect } from "@/lib/driver-guard";

export const metadata: Metadata = { title: "Mes clients" };

const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric" }).format(d);

async function List({ searchParams }: { searchParams: Promise<{ q?: string; efface?: string; page?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0,80) : "";
  const efface = params.efface;
  const page = parsePortfolioPage(params.page);
  const erased = efface ? (
    <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">Données du client effacées. Ses factures sont gardées pour la comptabilité.</p>
  ) : null;
  let unavailable = false;
  if (isDriverPilot(process.env)) {
    const report = await getClientPortfolio(id,q,page).catch(()=>null);
    if(report)return <>{erased}<PortfolioMetrics summary={report.summary}/><PortfolioList data={report} page={page} q={q}/></>;
    unavailable = true;
  }
  const warning = unavailable ? <p role="alert" className="rounded-2xl bg-accent-soft p-4 text-sm">Les indicateurs et les rattachements sont indisponibles. Le répertoire classique reste accessible. Vérifie la migration 0052 du pilote.</p> : null;
  const clients = await listClients(id,q);
  if (clients.length === 0)
    return (
      <>
      {erased}{warning}
      <p className="rounded-2xl bg-raised p-5 text-muted">
        {q ? "Aucun client ne correspond à ta recherche." : "Pas encore de client. Ils s'ajoutent tout seuls quand tu crées une course ou qu'un client réserve sur ta page."}
      </p>
      </>
    );
  return (
    <>
    {erased}{warning}
    <ul className="flex flex-col gap-2">
      {clients.map((c) => (
        <li key={c.id} className="flex items-center gap-2 rounded-2xl bg-raised p-2 pl-4">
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

export default function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; efface?: string; page?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-3xl font-bold">Mes clients</h1>
      {isDriverPilot(process.env) && <Link href="/espace/clients/nouveau" className="inline-flex min-h-12 items-center rounded-xl bg-brand px-4 font-bold text-brand-ink">Ajouter un client</Link>}</div>
      <p className="text-muted">Tes clients restent à toi : tes collègues ne les voient jamais.</p>
      <form role="search" className="flex gap-2">
        <label htmlFor="q" className="sr-only">Rechercher un client</label>
        <input id="q" name="q" type="search" placeholder="Nom, téléphone, société…" maxLength={80}
          className="min-h-11 grow rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
        <button type="submit" className="min-h-11 rounded-xl bg-brand px-4 font-bold text-brand-ink">Rechercher</button>
      </form>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <List searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
