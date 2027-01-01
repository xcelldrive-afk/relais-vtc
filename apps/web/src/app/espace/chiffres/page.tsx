import { formatEuros } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { MonthBars } from "@/components/month-bars";
import { getReliability, reliabilityLabel } from "@/lib/sharing/reliability";
import { getMonthlyStats, getOrigins } from "@/lib/stats";
import {group,Row} from "@/components/ui";
import {hasFullApp} from "@/lib/pilot-config";
import {getPilotRevenueReport} from "@/lib/pilot-revenue";
import {PilotRevenuePanel} from "@/components/pilot-revenue";

export const metadata: Metadata = { title: "Mes chiffres" };

const monthLong = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));

function Delta({ now, before }: { now: number; before: number }) {
  if (before === 0 || now === before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return <span className="text-sm text-muted">{pct > 0 ? `+${pct}` : pct} % sur le mois précédent</span>;
}

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const pilot=hasFullApp(process.env),now=new Date();
  const [statsRead,reliability,origins,report]=await Promise.all([
    getMonthlyStats(id,now).catch(()=>null),getReliability(id,[id]),getOrigins(id,now).catch(()=>null),
    pilot?getPilotRevenueReport(id,now).catch(()=>null):Promise.resolve(null),
  ]);
  const stats=statsRead??[];
  const mine = reliability.get(id);
  const cur = stats[stats.length - 1];
  const prev = stats[stats.length - 2];
  const year = stats.reduce((a, s) => ({
    rides: a.rides + s.ridesDriven, invoiced: a.invoiced + s.invoicedCents, share: a.share + s.shareCommissionCents, partner: a.partner + s.partnerCommissionCents,
  }), { rides: 0, invoiced: 0, share: 0, partner: 0 });
  const tile = "flex flex-col gap-1 rounded-2xl bg-raised p-4";
  const legacy=cur&&prev?(
    <>
      <section aria-labelledby="ce-mois" className="grid grid-cols-2 gap-2">
        <h2 id="ce-mois" className="col-span-2 font-display text-xl font-bold first-letter:uppercase">{monthLong(cur.month)}</h2>
        <div className={tile}>
          <p className="text-sm text-muted">Courses terminées</p>
          <p className="break-words font-display text-2xl font-bold tabular-nums">{cur.ridesDriven}</p>
          <Delta now={cur.ridesDriven} before={prev.ridesDriven} />
        </div>
        <div className={tile}>
          <p className="text-sm text-muted">Facturé (TTC)</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatEuros(cur.invoicedCents)}</p>
          <Delta now={cur.invoicedCents} before={prev.invoicedCents} />
        </div>
        <div className={tile}>
          <p className="text-sm text-muted">Commission de partage estimée</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatEuros(cur.shareCommissionCents)}</p>
          <span className="text-sm text-muted">{cur.sharedOut} course{cur.sharedOut > 1 ? "s" : ""} partagée{cur.sharedOut > 1 ? "s" : ""}</span>
        </div>
        <div className={tile}>
          <p className="text-sm text-muted">Commissions partenaires calculées</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatEuros(cur.partnerCommissionCents)}</p>
          <Link href="/espace/partenaires" className="text-sm font-semibold text-brand underline">Mes partenaires</Link>
        </div>
      </section>

      <MonthBars title="Facturé par mois (TTC)" items={stats.map((s) => ({
        month: s.month, value: s.invoicedCents, label: `${formatEuros(s.invoicedCents)} · ${s.ridesDriven} course${s.ridesDriven > 1 ? "s" : ""}`,
      }))} />

      <section aria-labelledby="detail" className="flex flex-col gap-2">
        <h2 id="detail" className="font-display text-lg font-bold">Détail des 12 derniers mois</h2>
        <div role="region" aria-labelledby="detail" tabIndex={0} className="min-w-0 overflow-x-auto rounded-2xl border border-line bg-raised">
          <table className="w-full min-w-max text-sm tabular-nums">
            <thead className="text-left text-muted">
              <tr>
                <th scope="col" className="p-3 font-semibold">Mois</th>
                <th scope="col" className="p-3 text-right font-semibold">Courses</th>
                <th scope="col" className="p-3 text-right font-semibold">Facturé</th>
                <th scope="col" className="p-3 text-right font-semibold">Partage</th>
                <th scope="col" className="p-3 text-right font-semibold">Partenaires</th>
              </tr>
            </thead>
            <tbody>
              {[...stats].reverse().map((s) => (
                <tr key={s.month} className="border-t border-hairline">
                  <th scope="row" className="p-3 text-left font-normal first-letter:uppercase">{monthLong(s.month)}</th>
                  <td className="p-3 text-right">{s.ridesDriven}</td>
                  <td className="p-3 text-right">{formatEuros(s.invoicedCents)}</td>
                  <td className="p-3 text-right">{formatEuros(s.shareCommissionCents)}</td>
                  <td className="p-3 text-right">{formatEuros(s.partnerCommissionCents)}</td>
                </tr>
              ))}
              <tr className="border-t border-line font-semibold">
                <th scope="row" className="p-3 text-left">12 mois</th>
                <td className="p-3 text-right">{year.rides}</td>
                <td className="p-3 text-right">{formatEuros(year.invoiced)}</td>
                <td className="p-3 text-right">{formatEuros(year.share)}</td>
                <td className="p-3 text-right">{formatEuros(year.partner)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  ):<p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm">Statistiques historiques indisponibles.</p>;
  return <>
      {pilot&&<PilotRevenuePanel report={report}/>}
      {pilot&&<nav aria-label="Relevés des plateformes" className={group}><Row href="/espace/chiffres/plateformes" detail="Courses terminées et NET enregistré par opérateur">Mes plateformes · relevé mensuel</Row></nav>}
      <nav aria-label="Dépenses" className={group}><Row href="/espace/chiffres/depenses" detail="Carburant, péages, assurance : ce qu’il te reste">Mes dépenses</Row></nav>
      {pilot?<details className="rounded-2xl border border-line bg-raised px-3"><summary className="min-h-12 content-center cursor-pointer font-semibold">Activité historique et estimations de commissions</summary><div className="grid gap-4 pb-3">{legacy}<p className="text-xs text-muted">Le partage et les commissions partenaires de ce tableau sont calculés d’après les tarifs figés ; ils ne sont pas un rapprochement du registre test.</p></div></details>:legacy}
      {origins===null ? <p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm">Origine des courses momentanément indisponible.</p> : origins.length > 0 ? (
        <section aria-labelledby="origines" className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
          <h2 id="origines" className="font-semibold">D&apos;où viennent mes courses (12 derniers mois)</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-1 font-semibold">Origine</th>
                <th className="py-1 text-right font-semibold">Courses</th>
                <th className="py-1 text-right font-semibold">Montant estimé</th>
              </tr>
            </thead>
            <tbody>
              {origins.map((o) => (
                <tr key={o.key} className="border-t border-hairline">
                  <td className="py-2">{o.label}</td>
                  <td className="py-2 text-right tabular-nums">{o.rides}</td>
                  <td className="py-2 text-right tabular-nums">{o.cents===null?<span className="text-muted">Incomplet</span>:formatEuros(o.cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted">Courses terminées que tu as roulées. Montant de base enregistré pour tes propres dossiers et NET estimé pour les courses de collègues, hors suppléments. Aucun encaissement confirmé. Un montant incomplet signale un prix ou une répartition manquante ou non exploitable.</p>
        </section>
      ) : <p className="text-sm text-muted">Aucune course terminée roulée sur cette période.</p>}
      {mine && (
        <section aria-labelledby="fiabilite" className="flex flex-col gap-1 rounded-2xl border border-line bg-raised p-4">
          <h2 id="fiabilite" className="font-semibold">Ma fiabilité (12 derniers mois)</h2>
          <p>{reliabilityLabel(mine)}</p>
          <p className="text-xs text-muted">
            Ce que tes collègues voient quand ils te confient une course : courses prises et faites, désistements (tardif : moins de 24 h avant)
            et arrivées plus de 10 min après l&apos;heure.
          </p>
        </section>
      )}
      <p className="text-xs text-muted">
        Courses terminées que tu as roulées. Facturé : tes factures (transport et sous-traitance). Partage : ta commission sur les courses confiées à un collègue, après frais de carte et frais de plateforme. Partenaires : commissions dues sur tes courses apportées. Version de test : aucun encaissement réel.
      </p>
    </>;
}

export default function StatsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-5 px-4 py-8 sm:px-5">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes chiffres</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
