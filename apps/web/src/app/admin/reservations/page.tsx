import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { connection } from "next/server";
import { BookingReferenceSearch } from "@/components/booking-reference-search";
import { normalizeBookingReference, findAdminWebBookingByReference } from "@/lib/bookings/reference";
import { Suspense } from "react";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { getAdminReservations, reservationFilter, reservationPage, RESERVATION_FILTERS,
  RESERVATION_PAGE_SIZE, RESERVATION_MAX_PAGE, type ReservationFilter } from "@/lib/admin-reservations";
import { STATUS_LABELS, dayLabel, timeLabel } from "@/lib/booking-labels";

import { pilotPaymentStates } from "@/lib/payments/required-payment-server";
import { paymentLabel,paymentBlocksDeparture } from "@/lib/payments/required-payment";
import { isDriverPilot } from "@/lib/pilot-config";

export const metadata: Metadata = { title: "Réservations web", robots: { index: false, follow: false } };
type Search = Promise<{ vue?: string | string[]; page?: string | string[]; reference?: string | string[] }>;

const url = (view: ReservationFilter, page = 1) => `/admin/reservations?vue=${view}${page > 1 ? `&page=${page}` : ""}`;

async function ReservationList({ searchParams }: { searchParams: Search }) {
  await connection();
  const adminId = await adminIdOrNotFound();
  const params = await searchParams;
  const pilot = isDriverPilot(process.env);
  if (pilot && params.reference !== undefined) {
    const ref = normalizeBookingReference(params.reference);
    let error = ref ? undefined : "Saisis une référence au format RV-2612-000042.";
    let result: Awaited<ReturnType<typeof findAdminWebBookingByReference>> = null;
    if (ref) {
      try { result = await findAdminWebBookingByReference(adminId, ref); }
      catch { error = "Recherche indisponible. Vérifie la migration 0050 de la base pilote."; }
      if (!error && !result) error = "Aucune demande web ne correspond à cette référence.";
    }
    const payments=await pilotPaymentStates(adminId,result?[result.reference]:[]);
    return <>
      <BookingReferenceSearch action="/admin/reservations" value={ref ?? ""} error={error} />
      {result && <section aria-label="Réservation trouvée" className="grid gap-2 rounded-2xl border border-line bg-raised p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong>{result.reference}</strong><span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">{payments[result.reference]&&["confirmed","accepted"].includes(result.status)&&paymentBlocksDeparture(payments[result.reference]!)?"Attribution / règlement à valider":STATUS_LABELS[result.status] ?? "État non reconnu"}</span></div>
        {payments[result.reference]&&payments[result.reference]!=="not_required"&&<p className="font-semibold text-sm text-brand">{paymentLabel(payments[result.reference]!)}</p>}
        <p>{dayLabel(result.pickupAt)} à {timeLabel(result.pickupAt)}</p>
        <p className="text-sm text-muted">Détentrice : {result.owner} · Entreprise attribuée : {result.carrier ?? "Non renseignée"}</p>
        {["draft", "quoted", "confirmed"].includes(result.status) && result.pickupAt >= new Date() && <Link href={`/admin/dispatch/agenda?course=${encodeURIComponent(result.reference)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">Ouvrir la présélection</Link>}
      </section>}
      <Link href="/admin/reservations" className="inline-flex min-h-11 items-center font-semibold text-brand underline">Retour à toutes les réservations</Link>
    </>;
  }
  const view = reservationFilter(params.vue);
  const page = reservationPage(params.page);
  const { counts, items } = await getAdminReservations(adminId, view, page);
  const payments=await pilotPaymentStates(adminId,items.map(i=>i.reference));
  const title = RESERVATION_FILTERS.find((tab) => tab.id === view)!.label;
  const maxPage = Math.min(RESERVATION_MAX_PAGE, Math.max(1, Math.ceil(counts[view] / RESERVATION_PAGE_SIZE)));

  return (
    <>
      {pilot && <BookingReferenceSearch action="/admin/reservations" />}
      <nav aria-label="État des réservations" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {RESERVATION_FILTERS.map(({ id, label }) => (
          <Link key={id} href={url(id)} aria-current={id === view ? "page" : undefined}
            className={`grid min-h-20 content-center gap-1 rounded-2xl border px-3 py-2 ${id === view ? "border-brand bg-brand-soft text-brand" : "border-line bg-raised hover:bg-sunken"}`}>
            <span className="text-sm font-semibold">{label}</span>
            <strong className="font-display text-2xl tabular-nums">{counts[id]}</strong>
          </Link>
        ))}
      </nav>
      <section aria-labelledby="titre-liste" className="grid gap-3">
        <h2 id="titre-liste" className="text-xl font-bold">{title}</h2>
        {items.length > 0 ? (
          <ul className="grid gap-2">
            {items.map((item) => (
              <li key={item.reference} className="grid gap-2 rounded-2xl border border-hairline bg-raised p-4 sm:grid-cols-[1fr_1.2fr_auto]">
                <div>
                  <p className="font-bold">{item.reference}</p>
                  <p className="text-sm text-muted">{dayLabel(item.pickupAt)} à {timeLabel(item.pickupAt)}</p>
                </div>
                <div className="min-w-0 break-words text-sm">
                  <p><span className="text-muted">Détentrice : </span>{item.owner}</p>
                  <p><span className="text-muted">Entreprise attribuée : </span>{item.carrier ?? "Non renseignée"}</p>
                </div>
                <div className="grid justify-items-start gap-1">
                  <span className="w-fit rounded-full bg-sunken px-3 py-1 text-xs font-semibold">{payments[item.reference]&&["confirmed","accepted"].includes(item.status)&&paymentBlocksDeparture(payments[item.reference]!)?"Attribution / règlement à valider":STATUS_LABELS[item.status] ?? "État non reconnu"}</span>
                  {payments[item.reference]&&payments[item.reference]!=="not_required"&&<span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold">{paymentLabel(payments[item.reference]!)}</span>}
                  {pilot && (view === "attente" || item.status === "confirmed") && item.pickupAt >= new Date() && (
                    <Link href={`/admin/dispatch/agenda?course=${encodeURIComponent(item.reference)}`}
                      className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">
                      {item.status === "confirmed" ? "Proposer à un chauffeur" : "Présélectionner les chauffeurs"}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-hairline bg-raised p-4 text-muted">
            {page > maxPage ? <>Cette page est vide. <Link className="font-semibold text-brand underline" href={url(view)}>Revenir à la première page</Link>.</> : "Aucune réservation dans cette catégorie pour la période."}
          </p>
        )}
      </section>
      {(maxPage > 1 && page <= maxPage) && (
        <nav aria-label="Pages des réservations" className="flex flex-wrap items-center justify-between gap-2">
          {page > 1 && <Link className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold" href={url(view, page - 1)}>Page précédente</Link>}
          <span className="text-sm text-muted">Page {page} sur {maxPage}</span>
          {page < maxPage && <Link className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold" href={url(view, page + 1)}>Page suivante</Link>}
        </nav>
      )}
    </>
  );
}

export default function ReservationsPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto grid w-full max-w-5xl gap-5 px-5 py-6">
      <header className="grid gap-2">
        <p className="text-sm font-semibold text-brand">Administration · lecture seule</p>
        <h1 className="text-3xl font-bold">Réservations web</h1>
        <p className="max-w-2xl text-sm text-muted">
          Suivi des demandes faites via les pages passager. Dates de prise en charge : des 7 derniers jours aux 30 prochains, en heure de Paris.
        </p>
      </header>
      <Suspense fallback={<RelaisLoader label="Chargement des réservations…" />}>
        <ReservationList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
