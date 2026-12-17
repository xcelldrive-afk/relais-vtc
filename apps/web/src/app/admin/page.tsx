import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getAdminOverview } from "@/lib/admin";
import { adminIdOrNotFound } from "@/lib/admin-guard";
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
  const o = await getAdminOverview(adminId, month);
  return (
    <>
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
          <Link href={`/admin?mois=${shiftMonth(month, -1)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">←</Link>
          <h2 id="mois" className="font-display text-xl font-bold first-letter:uppercase">{monthLabel(month)}</h2>
          {month < current ? (
            <Link href={`/admin?mois=${shiftMonth(month, 1)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">→</Link>
          ) : <span className="min-w-11" />}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Tile label="Nouveaux chauffeurs" value={o.newDrivers} />
          <Tile label="Courses (hors annulées)" value={o.rides} />
          <Tile label="Courses terminées" value={o.ridesCompleted} />
          <Tile label="Chiffre des courses terminées" value={formatEuros(o.revenueCents)} hint="TTC, tous chauffeurs" />
          <Tile label="Courses partagées terminées" value={o.sharedCompleted} />
          <Tile label="Frais de plateforme" value={formatEuros(o.platformCents)} hint="5 % après frais Stripe · mode test" />
          <Tile label="Demandes en ligne" value={o.publicRequests} hint="pages de réservation des chauffeurs" />
          <Tile label="Partenaires actifs" value={o.partnersActive} />
          <Tile label="Courses apportées terminées" value={o.partnerRides} />
        </div>
      </section>
      <p className="text-xs text-muted">Aucun paiement réel n&apos;est encaissé tant que la validation juridique n&apos;est pas faite : les montants sont calculés, pas versés.</p>
    </>
  );
}

export default function AdminHome({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-6">
      <h1 className="font-display text-3xl font-bold">Vue d&apos;ensemble</h1>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Overview searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
