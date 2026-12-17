import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getMonthlyStats, type MonthStats } from "@/lib/stats";

export const metadata: Metadata = { title: "Mes chiffres" };

const monthShort = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`)).replace(".", "");
const monthLong = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));

function Delta({ now, before }: { now: number; before: number }) {
  if (before === 0 || now === before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return <span className="text-sm text-muted">{pct > 0 ? `+${pct}` : pct} % sur le mois précédent</span>;
}

/** Histogramme du facturé par mois : une seule série, barres fines ancrées à la base, valeur au survol, tableau en dessous. */
function InvoicedChart({ stats }: { stats: MonthStats[] }) {
  const max = Math.max(...stats.map((s) => s.invoicedCents), 1);
  return (
    <figure className="flex flex-col gap-2 rounded-2xl bg-raised p-4">
      <figcaption className="font-display text-lg font-bold">Facturé par mois (TTC)</figcaption>
      <div className="relative flex h-44 items-end gap-0.5 border-b border-hairline" role="img" aria-label="Montant facturé sur les 12 derniers mois ; le détail est dans le tableau ci-dessous.">
        {stats.map((s, i) => {
          const h = s.invoicedCents === 0 ? 0 : Math.max(2, Math.round((s.invoicedCents / max) * 100));
          return (
            <div key={s.month} className="group relative flex h-full flex-1 items-end justify-center" tabIndex={0} aria-label={`${monthLong(s.month)} : ${formatEuros(s.invoicedCents)}`}>
              <div className={`w-full max-w-6 rounded-t ${i === stats.length - 1 ? "bg-brand" : "bg-brand/70"}`} style={{ height: `${h}%` }} />
              <span className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-xs text-surface group-hover:block group-focus:block">
                {monthLong(s.month)} · {formatEuros(s.invoicedCents)} · {s.ridesDriven} course{s.ridesDriven > 1 ? "s" : ""}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-0.5 text-center text-[11px] text-muted" aria-hidden="true">
        {stats.map((s) => <span key={s.month} className="flex-1 first-letter:uppercase">{monthShort(s.month)}</span>)}
      </div>
    </figure>
  );
}

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const stats = await getMonthlyStats(id);
  const cur = stats[stats.length - 1]!;
  const prev = stats[stats.length - 2]!;
  const year = stats.reduce((a, s) => ({
    rides: a.rides + s.ridesDriven, invoiced: a.invoiced + s.invoicedCents, share: a.share + s.shareCommissionCents, partner: a.partner + s.partnerCommissionCents,
  }), { rides: 0, invoiced: 0, share: 0, partner: 0 });
  const tile = "flex flex-col gap-1 rounded-2xl bg-raised p-4";
  return (
    <>
      <section aria-labelledby="ce-mois" className="grid grid-cols-2 gap-2">
        <h2 id="ce-mois" className="col-span-2 font-display text-xl font-bold first-letter:uppercase">{monthLong(cur.month)}</h2>
        <div className={tile}>
          <p className="text-sm text-muted">Courses terminées</p>
          <p className="font-display text-2xl font-bold tabular-nums">{cur.ridesDriven}</p>
          <Delta now={cur.ridesDriven} before={prev.ridesDriven} />
        </div>
        <div className={tile}>
          <p className="text-sm text-muted">Facturé (TTC)</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatEuros(cur.invoicedCents)}</p>
          <Delta now={cur.invoicedCents} before={prev.invoicedCents} />
        </div>
        <div className={tile}>
          <p className="text-sm text-muted">Gagné en partageant</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatEuros(cur.shareCommissionCents)}</p>
          <span className="text-sm text-muted">{cur.sharedOut} course{cur.sharedOut > 1 ? "s" : ""} partagée{cur.sharedOut > 1 ? "s" : ""}</span>
        </div>
        <div className={tile}>
          <p className="text-sm text-muted">Dû à tes partenaires</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatEuros(cur.partnerCommissionCents)}</p>
          <Link href="/espace/partenaires" className="text-sm font-semibold text-brand underline">Mes partenaires</Link>
        </div>
      </section>

      <InvoicedChart stats={stats} />

      <section aria-labelledby="detail" className="flex flex-col gap-2">
        <h2 id="detail" className="font-display text-lg font-bold">Détail des 12 derniers mois</h2>
        <div className="overflow-x-auto rounded-2xl bg-raised">
          <table className="w-full text-sm tabular-nums">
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
      <p className="text-xs text-muted">
        Courses terminées que tu as roulées. Facturé : tes factures (transport et sous-traitance). Partage : ta commission sur les courses confiées à un collègue, après frais de carte et frais de plateforme. Partenaires : commissions dues sur tes courses apportées. Version de test : aucun encaissement réel.
      </p>
    </>
  );
}

export default function StatsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Mes chiffres</h1>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
