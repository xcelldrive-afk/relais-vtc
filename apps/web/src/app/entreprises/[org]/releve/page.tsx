import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { Back, btn, group, MonthNav } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { byCenter, getBusinessStatement, monthLabel, scopeBusinessStatement, statementTotal } from "@/lib/business-statement";
import { parseMonth, shiftMonth } from "@/lib/documents/list";
import { hasFullApp } from "@/lib/pilot-config";
import { OrgTabs } from "../../org-tabs";

export const metadata: Metadata = { title: "Relevé mensuel", robots: { index: false, follow: false } };
const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);

export default async function BusinessStatementPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ mois?: string | string[]; centre?: string | string[] }> }) {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?espace=entreprise");
  if (!user.emailVerified) redirect("/entreprises");
  const { org } = await params;
  if (!z.uuid().safeParse(org).success) notFound();
  const query = await searchParams;
  const month = parseMonth(typeof query.mois === "string" ? query.mois : undefined), current = parseMonth(undefined);
  const full = await getBusinessStatement(user.id, org, month);
  if (!full) notFound();
  const base = `/entreprises/${org}/releve`;
  const scope = scopeBusinessStatement(full, query.centre);
  const s = scope.kind === "ok" ? scope.statement : null;
  const total = s ? statementTotal(s.rides) : 0;
  const exportUrl = (format: "pdf" | "csv", mode: "detail" | "synthese") => {
    const params = new URLSearchParams({ mois: month, format, mode });
    if (s?.selectedCenter) params.set("centre", s.selectedCenter.code);
    return `${base}/fichier?${params}`;
  };
  return <main className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-6 px-5 py-8">
    <Back href="/entreprises">Mes entreprises</Back>
    <header className="grid gap-2">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{full.company}</h1>
      <p className="text-muted">Les courses faites dans le mois, par centre de coûts.</p>
    </header>
    <OrgTabs org={org} manager current="releve" />
    <MonthNav id="mois" label={monthLabel(month)} previous={`${base}?mois=${shiftMonth(month, -1)}`} next={month < current ? `${base}?mois=${shiftMonth(month, 1)}` : undefined} />
    {scope.kind !== "limit" && full.rides.length > 0 && <form method="get" action={base} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
      <input type="hidden" name="mois" value={month} />
      <label htmlFor="centre" className="font-semibold">Centre de coûts</label>
      <div className="flex flex-wrap gap-3">
        <select id="centre" name="centre" defaultValue={s?.selectedCenter?.code ?? ""} className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 text-ink">
          <option value="">Tous les centres</option>
          {byCenter(full.rides).map(c => <option key={c.code} value={c.code}>{c.code} · {c.label}</option>)}
        </select>
        <button type="submit" className={btn.primary}>Afficher</button>
      </div>
      <p className="text-sm text-muted">Le changement de mois réinitialise le filtre.</p>
    </form>}
    {scope.kind === "limit" ? <p role="status" className="rounded-xl bg-accent-soft p-4">Ce relevé atteint la limite de lecture de 2 000 courses. Les totaux et téléchargements sont suspendus pour éviter un relevé incomplet. Contactez Relais VTC pour obtenir le relevé complet.</p>
      : !s ? <div role="status" className="grid gap-2 rounded-xl bg-accent-soft p-4"><p>Centre introuvable pour ce mois.</p><Link href={`${base}?mois=${month}`} className="min-h-11 w-fit content-center font-semibold text-brand underline">Afficher tous les centres</Link></div>
      : s.rides.length === 0 ? <p className="text-muted">Aucune course faite ce mois-ci. Une course apparaît ici dès qu’elle est terminée.</p> : <>
      <section aria-labelledby="total" className="grid gap-4">
        {s.selectedCenter && <p className="font-semibold text-brand">Périmètre : {s.selectedCenter.code} · {s.selectedCenter.label}</p>}
        <h2 id="total" className="flex flex-wrap items-baseline justify-between gap-3 text-lg">{s.rides.length} course{s.rides.length > 1 ? "s" : ""}<span className="font-display text-3xl font-medium tabular-nums">{formatEuros(total)}</span></h2>
        <dl className="grid gap-2 border-t border-line pt-4">
          {byCenter(s.rides).map((c) => <div key={c.code} className="flex items-baseline justify-between gap-4">
            <dt className="min-w-0 break-words">{c.label} <span className="text-sm text-muted">{c.code}, {c.rides} course{c.rides > 1 ? "s" : ""}</span></dt><dd className="shrink-0 tabular-nums">{formatEuros(c.cents)}</dd>
          </div>)}
        </dl>
        <div className="grid gap-4 border-t border-line pt-4">
          <div className="grid gap-2">
            <h3 className="font-semibold">Synthèse comptable</h3>
            <p className="text-sm text-muted">Totaux par centre, sans noms ni adresses des voyageurs, ni références individuelles.</p>
            <div className="flex flex-wrap gap-3">
              <a href={exportUrl("pdf","synthese")} className={btn.primary}>Synthèse PDF</a>
              <a href={exportUrl("csv","synthese")} className={btn.secondary}>Synthèse Excel (CSV)</a>
            </div>
          </div>
          <div className="grid gap-2">
            <h3 className="font-semibold">Relevé détaillé</h3>
            <p className="text-sm text-muted">Contient les noms et adresses des voyageurs. À partager uniquement avec les personnes habilitées.</p>
            <div className="flex flex-wrap gap-3">
              <a href={exportUrl("pdf","detail")} className={btn.secondary}>Relevé PDF</a>
              <a href={exportUrl("csv","detail")} className={btn.secondary}>Relevé Excel (CSV)</a>
            </div>
          </div>
        </div>
      </section>
      <section aria-labelledby="detail" className="grid gap-3">
        <h2 id="detail" className="text-lg">Détail</h2>
        <ul className={group}>{s.rides.map((r) => <li key={r.reference} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 p-4">
          <p className="min-w-0 break-words font-medium">{r.traveller ?? "Voyageur non renseigné"}</p><p className="tabular-nums">{formatEuros(r.cents)}</p>
          <p className="col-span-2 break-words text-sm text-muted">{day(r.pickupAt)}, {r.from} vers {r.to}{r.absent ? ". Voyageur absent" : ""}</p>
          <p className="col-span-2 flex flex-wrap items-center gap-x-4 text-sm text-muted">{r.center}, {r.reference}{r.invoice && <Link href={`/suivi/${r.token}/facture`} prefetch={false} className="min-h-11 content-center font-semibold text-brand underline">Facture {r.invoice}</Link>}</p>
        </li>)}</ul>
      </section>
    </>}
    <p className="text-sm text-muted">Montants TTC. Ce relevé n’est pas une facture : chaque course a la sienne. Version de test, aucun paiement réel.</p>
  </main>;
}
