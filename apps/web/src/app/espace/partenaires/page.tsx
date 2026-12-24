import { formatEuros } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { parseMonth, shiftMonth } from "@/lib/documents/list";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { listPartners, PARTNER_KINDS } from "@/lib/partners";
import { NewPartnerForm } from "./new-partner-form";

export const metadata: Metadata = { title: "Mes partenaires" };

const monthLabel = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));

async function List({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const month = parseMonth((await searchParams).mois);
  const current = parseMonth(undefined);
  const partners = await listPartners(id, month);
  const total = partners.reduce((s, p) => s + p.commissionCents, 0);
  return (
    <>
      <nav aria-label="Choisir le mois" className="flex items-center justify-between gap-2">
        <Link href={`/espace/partenaires?mois=${shiftMonth(month, -1)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">← Précédent</Link>
        <p className="font-semibold first-letter:uppercase">{monthLabel(month)}</p>
        {month < current ? (
          <Link href={`/espace/partenaires?mois=${shiftMonth(month, 1)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Suivant →</Link>
        ) : (
          <span className="min-w-24" />
        )}
      </nav>
      {partners.length === 0 ? (
        <p className="rounded-2xl bg-raised p-5 text-muted">Pas encore de partenaire. Ajoute un hôtel, un restaurant ou une agence qui t&apos;envoie des clients.</p>
      ) : (
        <>
          <p className="text-sm text-muted">Commissions du mois (courses terminées) : <strong className="text-ink">{formatEuros(total)}</strong></p>
          <ul className="flex flex-col gap-2">
            {partners.map((p) => (
              <li key={p.id}>
                <Link href={`/espace/partenaires/${p.id}?mois=${month}`} className={`flex items-center gap-3 rounded-2xl bg-raised p-4 hover:bg-sunken ${p.active ? "" : "opacity-60"}`}>
                  <span className="flex min-w-0 grow flex-col">
                    <span className="truncate font-semibold">{p.name}{p.active ? "" : " · désactivé"}</span>
                    <span className="text-sm text-muted">{PARTNER_KINDS[p.kind]} · {String(p.commissionBp / 100).replace(".", ",")} % · {p.rides} course{p.rides > 1 ? "s" : ""}</span>
                  </span>
                  <span className="flex flex-col items-end">
                    <span className="font-semibold tabular-nums">{formatEuros(p.commissionCents)}</span>
                    <span className="text-xs text-muted">à lui verser</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export default function PartnersPage({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Mes partenaires</h1>
      <p className="text-muted">
        Hôtels, restaurants, agences, campings… Chacun reçoit un lien et un QR code vers ta page de réservation : les courses venues par là sont
        rattachées à lui, avec sa commission.
      </p>
      <Suspense fallback={<RelaisLoader />}>
        <List searchParams={searchParams} />
      </Suspense>
      <details className="rounded-2xl bg-raised p-4">
        <summary className="min-h-11 cursor-pointer content-center font-display text-lg font-bold">Ajouter un partenaire</summary>
        <div className="pt-3">
          <NewPartnerForm />
        </div>
      </details>
      <p className="text-xs text-muted">
        Montants indicatifs : le règlement aux partenaires (virement ou bons d&apos;achat) n&apos;est pas encore géré par l&apos;appli et le statut
        d&apos;apporteur d&apos;affaires reste à faire valider par un juriste.
      </p>
    </main>
  );
}
