import { formatEuros } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { group, PageHead, Row, MonthNav } from "@/components/ui";
import { MonthBars } from "@/components/month-bars";
import { getAdminOverview, getAdminTrend, getBusinessPending } from "@/lib/admin";
import { listIntros } from "@/lib/drivers/intro";
import { listOrders } from "@/lib/orders/admin";
import { countAdminIssues } from "@/lib/rides/issues";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { hasFullApp } from "@/lib/pilot-config";
import { parseMonth, shiftMonth } from "@/lib/documents/list";

export const metadata: Metadata = { title: "Vue d'ensemble", robots: { index: false } };

const monthLabel = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));

const Count = ({ n }: { n: number }) => <span className={`grid h-7 min-w-7 place-items-center rounded-full px-2 text-sm font-medium tabular-nums ${n > 0 ? "bg-accent text-deep" : "bg-sunken text-muted"}`}>{n}</span>;

function Tile({ label, value, href, hint }: { label: string; value: string | number; href?: string; hint?: string }) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className="break-words font-display text-2xl font-medium tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </>
  );
  return href ? <Link href={href} className="rounded-2xl border border-line bg-raised p-4 hover:bg-sunken">{body}</Link> : <div className="rounded-2xl border border-line bg-raised p-4">{body}</div>;
}

async function Overview({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  await connection();
  const adminId = await adminIdOrNotFound();
  const month = parseMonth((await searchParams).mois);
  const current = parseMonth(undefined);
  const [searching, o, trend, business, issues, intros] = await Promise.all([listOrders(adminId).then((l) => l && l.filter((x) => x.status === "searching").length).catch(() => null), getAdminOverview(adminId, month), getAdminTrend(adminId), hasFullApp(process.env) ? getBusinessPending(adminId) : null, countAdminIssues(adminId), listIntros(adminId).then((l) => l.filter((i) => i.waiting).length).catch(() => null)]);
  return (
    <>
      <section aria-labelledby="priorites" className="grid gap-3">
        <h2 id="priorites" className="text-xl">À traiter en priorité</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Tile label="Chauffeurs à vérifier" value={o.driversPending} href="/admin/chauffeurs?statut=pending" hint="Contrôler la fiche et les pièces" />
          <Tile label="Courses à attribuer" value={searching ?? "Indisponible"} href="/admin/courses" hint="Confirmées au client, sans chauffeur" />
          <Tile label="Problèmes de course" value={issues ?? "Indisponible"} href="/admin/problemes" hint="Clients qui demandent notre aide" />
        </div>
        <h3 className="mt-2 text-lg">Actions et contrôles</h3>
        <div className={group}>
          <Row href="/admin/reservations" detail="De la demande à la course">Réservations web</Row>
          {hasFullApp(process.env) && <>
            <Row href="/admin/invitations" detail="Un lien à envoyer à tes collègues">Inviter des chauffeurs</Row>
            <Row href="/admin/dispatch/suivi" detail="Offres en attente et courses à reprendre">Suivi du dispatch</Row>
            <Row href="/admin/dispatch/vigilance" detail="Courses urgentes et points de vigilance">Vigilance dispatch</Row>
            <Row href="/admin/demandes-entreprises" detail="À chiffrer, ou devis accepté sans course" end={business ? <Count n={business.rides} /> : undefined}>Demandes entreprises</Row>
            <Row href="/admin/entreprises" detail="Sociétés à vérifier et accès" end={business ? <Count n={business.accounts} /> : undefined}>Comptes entreprises</Row>
          </>}
          <Row href="/admin/presentations" detail="Textes des chauffeurs avant publication" end={intros === null ? undefined : <Count n={intros} />}>Présentations à relire</Row>
          <Row href="/admin/retours" detail="Problèmes, idées et questions">Retours des testeurs</Row>
          {!hasFullApp(process.env) && <>
            <Row href="/admin/assistance">Missions d’assistance</Row>
            <Row href="/admin/avis">Avis des passagers</Row>
          </>}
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
        <MonthNav id="mois" label={monthLabel(month)} previous={`/admin?mois=${shiftMonth(month, -1)}`}
          next={month < current ? `/admin?mois=${shiftMonth(month, 1)}` : undefined} />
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
        <div role="region" aria-labelledby="douze" tabIndex={0} className="overflow-x-auto rounded-2xl border border-line bg-raised">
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
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-6">
      <PageHead title="Pilotage du réseau" />
      <Suspense fallback={<RelaisLoader />}>
        <Overview searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
