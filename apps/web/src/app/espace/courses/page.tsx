import { formatEuros, RIDE_PLATFORMS, platformLabel } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hasFullApp } from "@/lib/pilot-config";
import { BookingReferenceSearch } from "@/components/booking-reference-search";
import { Chevron, Icon } from "@/components/icons";
import { btn, group, PageHead, Row } from "@/components/ui";
import { normalizeBookingReference, findDriverBookingByReference } from "@/lib/bookings/reference";
import { connection } from "next/server";
import { Suspense } from "react";
import { dayLabel, STATUS_LABELS, timeLabel, rideTitle } from "@/lib/booking-labels";
import { listBookingsView, parseBookingQueue, parsePage, parseView, type BookingQueue, type BookingSummary, type BookingView } from "@/lib/bookings/list";
import { bookingQueueHref, requestTiming } from "@/lib/bookings/queue";
import { parsePlatformFilter } from "@/lib/bookings/platform-filter";
import { driverIdOrRedirect } from "@/lib/driver-guard";

export const metadata: Metadata = { title: "Mes courses" };

type Param = string | string[];
type Search = { vue?: Param; q?: Param; page?: Param; rendue?: Param; filtre?: Param; reference?: Param; plateforme?: Param };
const scalar = (p?: Param) => typeof p === "string" ? p : undefined;

const QUEUES: [BookingQueue, string][] = [["tout", "Tout"], ["web", "Demandes web"], ["devis", "Devis à suivre"], ["brouillons", "Autres brouillons"]];
const QUEUE_EMPTY: Record<BookingQueue, string> = {
  tout: "Rien à traiter : pas de demande à confirmer ni de devis en attente.",
  web: "Aucune nouvelle demande web ou QR à traiter.",
  devis: "Aucun devis à suivre avant le départ.",
  brouillons: "Aucun autre brouillon à traiter.",
};

const TABS: [BookingView, string][] = [["a-venir", "À venir"], ["a-traiter", "À traiter"], ["passees", "Passées"]];
const EMPTY: Record<BookingView, string> = {
  "a-venir": "Aucune course à venir.",
  "a-traiter": "Rien à traiter : pas de demande à confirmer ni de devis en attente.",
  passees: "Aucune course passée.",
};

function Ride({ b, withDate, now }: { b: BookingSummary; withDate: boolean; now: Date }) {
  const pending = b.status === "draft" || b.status === "quoted";
  const timing = requestTiming(b.pickupAt, now);
  const close = pending && b.status === "draft" && !!b.channel && timing === "proche";
  const label = pending && timing === "passée" ? "Prise en charge passée" : STATUS_LABELS[b.status] ?? b.status;
  return (
    <Link href={`/espace/courses/${b.id}`} className="relais-row relais-action grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 px-4 py-3.5 hover:bg-sunken sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:gap-x-5">
      <span className="flex w-14 shrink-0 flex-col">
        <span className="font-display text-lg font-medium leading-6 tabular-nums">{timeLabel(b.pickupAt)}</span>
        {withDate && <span className="text-xs text-muted">{new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "2-digit" }).format(b.pickupAt)}</span>}
      </span>
      <span className="flex min-w-0 grow flex-col">
        <span className="break-words font-medium leading-6">{rideTitle(b)}</span>
        <span className="break-words text-sm text-muted">{b.pickupAddress} → {b.dropoffAddress}</span>
        {(b.channel || close) && <span className="mt-1.5 flex flex-wrap gap-1.5">
          {b.channel && <span className="rounded-md bg-brand-soft px-2 py-1 text-xs font-medium text-brand">{b.channel === "qr" ? "QR code" : "Demande web"}</span>}
          {close && <span className="rounded-md bg-accent-soft px-2 py-1 text-xs font-medium text-ink">Départ dans les 2 h</span>}
        </span>}
        {hasFullApp(process.env) && <span className="mt-1 text-xs text-muted">{b.reference}</span>}
        {hasFullApp(process.env) && b.isOwner && b.platform && <span className="mt-1.5 flex flex-wrap items-baseline gap-1.5"><span className="rounded-md bg-brand-soft px-2 py-1 text-xs font-medium text-brand">{platformLabel(b.platform)}</span>{b.platformRef && <span className="break-all text-xs text-muted">Réf. opérateur : {b.platformRef}</span>}</span>}
      </span>
      <span className="col-start-2 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-hairline pt-2 sm:col-start-auto sm:flex-col sm:items-end sm:border-0 sm:pt-0">
        <span className="font-medium leading-6 tabular-nums">{formatEuros(b.totalCents)}</span>
        <span className="text-sm text-muted">{label}</span>
      </span>
    </Link>
  );
}

async function List({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const sp = await searchParams;
  const pilot = hasFullApp(process.env);
  let referenceError: string | undefined;
  if (pilot && sp.reference !== undefined) {
    const ref = normalizeBookingReference(sp.reference);
    if (!ref) referenceError = "Saisis une référence au format RV-2612-000042.";
    else {
      let found: string | null = null;
      try { found = await findDriverBookingByReference(id, ref); }
      catch { referenceError = "Recherche indisponible. Réessaie dans un instant."; }
      if (found) redirect(`/espace/courses/${found}`);
      referenceError ??= "Aucune course accessible ne correspond à cette référence.";
    }
  }
  const view = parseView(scalar(sp.vue));
  const queue = view === "a-traiter" ? parseBookingQueue(sp.filtre) : "tout";
  const q = (scalar(sp.q) ?? "").trim().slice(0, 80);
  const page = parsePage(scalar(sp.page));
  const platform = pilot ? parsePlatformFilter(sp.plateforme) : "all";
  if (platform === "invalid") return <section className="rounded-2xl border border-line bg-raised p-5"><p role="alert">Filtre plateforme invalide. Aucune course n’a été recherchée.</p><Link className="mt-3 flex min-h-11 w-fit items-center font-semibold text-brand underline" href={bookingQueueHref(view, queue, q)}>Réinitialiser le filtre</Link></section>;
  const now = new Date();
  const { items, hasMore } = await listBookingsView(id, { view, queue, q, page, platform }, now);
  return (
    <>
      {sp.rendue && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          Course rendue : ton collègue est prévenu.{sp.rendue === "tardive" && " Elle est dans moins de 24 h, appelle-le aussi."}
        </p>
      )}
      <nav aria-label="Vues" className="flex gap-6 border-b border-line">
        {TABS.map(([v, label]) => (
          <Link key={v} href={bookingQueueHref(v, v === view ? queue : "tout", q, 1, platform)} aria-current={v === view ? "page" : undefined}
            className={`-mb-px flex min-h-12 items-center border-b-2 font-medium ${v === view ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"}`}>
            {label}
          </Link>
        ))}
      </nav>
      {view === "a-traiter" && (
        <nav aria-label="Type de demandes" className="flex flex-wrap gap-2">
          {QUEUES.map(([key, label]) => (
            <Link key={key} href={bookingQueueHref(view, key, q, 1, platform)} aria-current={key === queue ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium ${key === queue ? "bg-brand text-brand-ink" : "bg-sunken text-ink hover:bg-line"}`}>
              {label}
            </Link>
          ))}
        </nav>
      )}
      {pilot&&view==="a-traiter"&&<div className={group}><Row href="/espace/courses/devis">Suivre mes devis et leurs échéances</Row></div>}
      <form role="search" className="grid gap-3">
        <input type="hidden" name="vue" value={view} />
        {queue !== "tout" && <input type="hidden" name="filtre" value={queue} />}
        {pilot && <div className="grid gap-1.5">
          <label htmlFor="plateforme" className="text-sm font-semibold">Plateforme de réservation</label>
          <select id="plateforme" name="plateforme" defaultValue={platform} className="min-h-12 w-full rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft">
            <option value="all">Toutes les courses</option>
            <option value="platforms">Mes courses de plateformes</option>
            {RIDE_PLATFORMS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <p className="text-xs text-muted">Le filtre plateforme concerne les courses de ton propre compte, pas celles reçues d'un collègue.</p>
        </div>}
        <div className="relative">
          <label htmlFor="q" className="sr-only">Rechercher une course</label>
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-muted" />
          <input id="q" name="q" type="search" defaultValue={q} placeholder={pilot ? "Adresse, client, réf. opérateur…" : "Client, adresse, n°"} maxLength={80}
            className="min-h-12 w-full rounded-xl border border-line bg-raised pl-11 pr-28 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
          <button type="submit" className="absolute right-0.5 top-0.5 min-h-11 rounded-lg px-4 text-sm font-semibold text-brand hover:bg-sunken">Rechercher</button>
        </div>
      </form>
      {items.length === 0 ? (
        <p className="py-6 text-muted">{q ? "Aucune course ne correspond à ta recherche." : platform !== "all" ? "Aucune course pour cette plateforme dans cette vue." : view === "a-traiter" ? QUEUE_EMPTY[queue] : EMPTY[view]}
          {q && pilot && platform === "all" && <Link href={`/espace/recherche?q=${encodeURIComponent(q)}`} className="flex min-h-11 w-fit items-center font-semibold text-brand underline">Chercher dans toutes les courses, les clients et les documents</Link>}</p>
      ) : view !== "a-venir" ? (
        <ul className={group}>
          {items.map((b) => <li key={b.id}><Ride b={b} withDate now={now} /></li>)}
        </ul>
      ) : (
        <div className="flex flex-col gap-8">
          {[...items.reduce((m, b) => m.set(dayLabel(b.pickupAt), [...(m.get(dayLabel(b.pickupAt)) ?? []), b]), new Map<string, BookingSummary[]>())].map(([day, list]) => (
            <section key={day} className="flex flex-col gap-3">
              <h2 className="text-lg first-letter:uppercase">{day}</h2>
              <ul className={group}>
                {list.map((b) => <li key={b.id}><Ride b={b} withDate={false} now={now} /></li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
      {(page > 1 || hasMore) && (
        <nav aria-label="Pages" className="flex items-center justify-between">
          {page > 1 ? <Link href={bookingQueueHref(view, queue, q, page - 1, platform)} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Page précédente</Link> : <span />}
          <span className="text-sm text-muted">Page {page}</span>
          {hasMore ? <Link href={bookingQueueHref(view, queue, q, page + 1, platform)} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Page suivante</Link> : <span />}
        </nav>
      )}
      {pilot && (
        <details open={Boolean(referenceError)} className="group border-t border-line">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">Retrouver une course par sa référence<Chevron className="transition-transform group-open:rotate-90" /></summary>
          <BookingReferenceSearch action="/espace/courses" value={(scalar(sp.reference) ?? "").slice(0, 32)} error={referenceError} />
        </details>
      )}
    </>
  );
}

export default function RidesPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <PageHead title="Mes courses" actions={<>
        <Link href="/espace/courses/nouvelle" className={btn.primary}><Icon name="plus" />Nouvelle course</Link>
        <Link href="/espace/courses/plateforme" className={btn.secondary}>Course plateforme</Link>
      </>} />
      <Suspense fallback={<RelaisLoader />}>
        <List searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
