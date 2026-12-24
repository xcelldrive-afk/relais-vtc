import { formatEuros } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { MonthBars } from "@/components/month-bars";
import { getAdminOverview, getAdminTrend } from "@/lib/admin";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { isDriverPilot } from "@/lib/pilot-config";
import { parseMonth, shiftMonth } from "@/lib/documents/list";

export const metadata: Metadata = { title: "Vue d'ensemble", robots: { index: false } };

const monthLabel = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));

function Tile({ label, value, href, hint }: { label: string; value: string | number; href?: string; hint?: string }) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className="font-display text-2xl font-bold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </>
  );
  return href ? <Link href={href} className="rounded-2xl bg-raised p-4 hover:bg-sunken">{body}</Link> : <div className="rounded-2xl bg-raised p-4">{body}</div>;
}

async function Overview({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  await connection();
  const adminId = await adminIdOrNotFound();
  const month = parseMonth((await searchParams).mois);
  const current = parseMonth(undefined);
  const [o, trend] = await Promise.all([getAdminOverview(adminId, month), getAdminTrend(adminId)]);
  return (
    <>
      <section aria-labelledby="priorites" className="rounded-3xl bg-ink p-5 text-surface sm:p-7">
        <p className="text-sm font-semibold text-brand-soft">Opérations</p>
        <h2 id="priorites" className="mt-1 text-2xl font-bold">À traiter en priorité</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/admin/reservations" className="flex min-h-12 flex-col justify-center rounded-xl bg-brand-soft px-4 py-2 font-semibold text-ink">
            Suivre les réservations web <span className="text-sm font-normal">De la demande à la course</span>
          </Link>
          <Link href="/admin/chauffeurs?statut=pending" className="flex min-h-12 flex-col justify-center rounded-xl bg-brand-soft px-4 py-2 font-semibold text-ink">
            Vérifier les chauffeurs <span className="text-sm font-normal">{o.driversPending} en attente</span>
          </Link>
          {isDriverPilot(process.env) && (
            <>
              <Link href="/admin/paiements" className="flex min-h-12 flex-col justify-center rounded-xl bg-brand-soft px-4 py-2 font-semibold text-ink">
                Règlements de test <span className="text-sm font-normal">Suivre les tentatives et les anomalies</span>
              </Link>
              <Link href="/admin/pilote" className="flex min-h-12 flex-col justify-center rounded-xl bg-brand-soft px-4 py-2 font-semibold text-ink">
                Préparation du pilote <span className="text-sm font-normal">Contrôler les fiches et les fonctions de réservation</span>
              </Link>
              <Link href="/admin/entreprises" className="flex min-h-12 flex-col justify-center rounded-xl bg-brand-soft px-4 py-2 font-semibold text-ink">
                Comptes entreprises <span className="text-sm font-normal">Créer une société et gérer ses accès</span>
              </Link>
              <Link href="/admin/demandes-entreprises" className="flex min-h-12 flex-col justify-center rounded-xl bg-brand-soft px-4 py-2 font-semibold text-ink">
                Demandes entreprises <span className="text-sm font-normal">Consulter les trajets transmis par les référents</span>
              </Link>
              <Link href="/admin/dispatch/suivi" className="flex min-h-12 flex-col justify-center rounded-xl bg-brand-soft px-4 py-2 font-semibold text-ink">
                Suivre le dispatch <span className="text-sm font-normal">Offres en attente et courses à reprendre</span>
              </Link>
              <Link href="/admin/dispatch" className="flex min-h-12 items-center rounded-xl border border-white/30 px-4 py-2 font-semibold hover:bg-white/10">
                Simuler le dispatch
              </Link>
            </>
          )}
          <Link href="/admin/assistance" className="flex min-h-12 items-center rounded-xl border border-white/30 px-4 py-2 font-semibold hover:bg-white/10">Missions d’assistance</Link>
          <Link href="/admin/retours" className="flex min-h-12 items-center rounded-xl border border-white/30 px-4 py-2 font-semibold hover:bg-white/10">Retours des testeurs</Link>
          <Link href="/admin/avis" className="flex min-h-12 items-center rounded-xl border border-white/30 px-4 py-2 font-semibold hover:bg-white/10">Avis des passagers</Link>
        </div>
      </section>
      <section aria-labelledby="reseau" className="flex flex-col gap-2">
        <h2 id="reseau" className="font-display text-xl font-bold">Réseau, aujourd&apos;hui</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile label="À vérifier" value={o.driversPending} href="/admin/chauffeurs?statut=pending" />
          <Tile label="Vérifiés" value={o.driversVerified} href="/admin/chauffeurs?statut=verified" />
          <Tile label="Suspendus" value={o.driversSuspended} href="/admin/chauffeurs?statut=suspended" />
          <Tile label="Offres ouvertes" value={o.openOffers} hint="courses proposées, non expirées" />
        </div>
      </section>
      <section aria-labelledby="mois" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Link href={`/admin?mois=${shiftMonth(month, -1)}`} aria-label="Mois précédent" className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">←</Link>
          <h2 id="mois" className="font-display text-xl font-bold first-letter:uppercase">{monthLabel(month)}</h2>
          {month < current ? (
            <Link href={`/admin?mois=${shiftMonth(month, 1)}`} aria-label="Mois suivant" className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">→</Link>
          ) : <span className="min-w-11" />}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Tile label="Nouveaux chauffeurs" value={o.newDrivers} />
          <Tile label="Courses (hors annulées)" value={o.rides} />
          <Tile label="Courses terminées" value={o.ridesCompleted} />
          <Tile label="Chiffre des courses terminées" value={formatEuros(o.revenueCents)} hint="TTC, tous chauffeurs" />
          <Tile label="Courses partagées terminées" value={o.sharedCompleted} />
          <Tile label="Frais de plateforme" value={formatEuros(o.platformCents)} hint="5 % après frais Stripe · mode test" />
          <Tile label="Demandes en ligne" value={o.publicRequests} href="/admin/reservations" hint="Demandes reçues, pas des courses confirmées" />
          <Tile label="Partenaires actifs" value={o.partnersActive} />
          <Tile label="Courses apportées terminées" value={o.partnerRides} />
        </div>
      </section>
      <MonthBars title="Courses terminées par mois" items={trend.map((t) => ({
        month: t.month, value: t.ridesCompleted, label: `${t.ridesCompleted} course${t.ridesCompleted > 1 ? "s" : ""} · ${formatEuros(t.revenueCents)}`,
      }))} />
      <section aria-labelledby="douze" className="flex flex-col gap-2">
        <h2 id="douze" className="font-display text-lg font-bold">12 derniers mois</h2>
        <div className="overflow-x-auto rounded-2xl bg-raised">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-left text-muted">
              <tr>
                <th scope="col" className="p-3 font-semibold">Mois</th>
                <th scope="col" className="p-3 text-right font-semibold">Courses</th>
                <th scope="col" className="p-3 text-right font-semibold">Chiffre TTC</th>
                <th scope="col" className="p-3 text-right font-semibold">Plateforme</th>
                <th scope="col" className="p-3 text-right font-semibold">Chauffeurs</th>
                <th scope="col" className="p-3 text-right font-semibold">Demandes</th>
              </tr>
            </thead>
            <tbody>
              {[...trend].reverse().map((t) => (
                <tr key={t.month} className="border-t border-hairline">
                  <th scope="row" className="p-3 text-left font-normal first-letter:uppercase">
                    <Link href={`/admin?mois=${t.month}`} className="underline">{monthLabel(t.month)}</Link>
                  </th>
                  <td className="p-3 text-right">{t.ridesCompleted}</td>
                  <td className="p-3 text-right">{formatEuros(t.revenueCents)}</td>
                  <td className="p-3 text-right">{formatEuros(t.platformCents)}</td>
                  <td className="p-3 text-right">+{t.newDrivers}</td>
                  <td className="p-3 text-right">{t.publicRequests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-muted">Aucun paiement réel n&apos;est encaissé tant que la validation juridique n&apos;est pas faite : les montants sont calculés, pas versés.</p>
    </>
  );
}

export default function AdminHome({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-5 py-6">
      <h1 className="font-display text-3xl font-bold">Pilotage du réseau</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Overview searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
