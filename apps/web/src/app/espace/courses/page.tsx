import { formatEuros } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isDriverPilot } from "@/lib/pilot-config";
import { BookingReferenceSearch } from "@/components/booking-reference-search";
import { normalizeBookingReference, findDriverBookingByReference } from "@/lib/bookings/reference";
import { connection } from "next/server";
import { Suspense } from "react";
import { dayLabel, STATUS_LABELS, timeLabel, rideTitle } from "@/lib/booking-labels";
import { listBookingsView, parseBookingQueue, parsePage, parseView, type BookingQueue, type BookingSummary, type BookingView } from "@/lib/bookings/list";
import { bookingQueueHref, requestTiming } from "@/lib/bookings/queue";
import { driverIdOrRedirect } from "@/lib/driver-guard";

export const metadata: Metadata = { title: "Mes courses" };

type Param = string | string[];
type Search = { vue?: Param; q?: Param; page?: Param; rendue?: Param; filtre?: Param; reference?: Param };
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
    <Link href={`/espace/courses/${b.id}`} className="flex items-center gap-4 rounded-2xl bg-raised p-4 hover:bg-sunken">
      <span className="flex flex-col">
        <span className="font-display text-xl font-bold tabular-nums">{timeLabel(b.pickupAt)}</span>
        {withDate && <span className="text-xs text-muted">{new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "2-digit" }).format(b.pickupAt)}</span>}
      </span>
      <span className="flex min-w-0 grow flex-col">
        <span className="truncate font-semibold">{rideTitle(b)}</span>
        {isDriverPilot(process.env) && <span className="text-xs text-muted">{b.reference}</span>}
        {b.channel && <span className="w-fit rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">{b.channel === "qr" ? "QR code" : "Demande web"}</span>}
        {close && <span className="w-fit rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-ink">Départ dans les 2 h</span>}
        <span className="truncate text-sm text-muted">{b.pickupAddress} → {b.dropoffAddress}</span>
      </span>
      <span className="flex flex-col items-end">
        <span className="font-semibold tabular-nums">{formatEuros(b.totalCents)}</span>
        <span className="text-xs text-muted">{label}</span>
      </span>
    </Link>
  );
}

async function List({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const sp = await searchParams;
  const pilot = isDriverPilot(process.env);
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
  const now = new Date();
  const { items, hasMore } = await listBookingsView(id, { view, queue, q, page }, now);
  return (
    <>
      {pilot && <BookingReferenceSearch action="/espace/courses" value={(scalar(sp.reference) ?? "").slice(0, 32)} error={referenceError} />}
      {sp.rendue && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          Course rendue : ton collègue est prévenu.{sp.rendue === "tardive" && " Elle est dans moins de 24 h, appelle-le aussi."}
        </p>
      )}
      <nav aria-label="Vues" className="grid grid-cols-3 gap-1 rounded-2xl bg-sunken p-1">
        {TABS.map(([v, label]) => (
          <Link key={v} href={bookingQueueHref(v, v === view ? queue : "tout", q)} aria-current={v === view ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold ${v === view ? "bg-raised text-ink shadow-sm" : "text-muted"}`}>
            {label}
          </Link>
        ))}
      </nav>
      {view === "a-traiter" && (
        <nav aria-label="Type de demandes" className="flex flex-wrap gap-2">
          {QUEUES.map(([key, label]) => (
            <Link key={key} href={bookingQueueHref(view, key, q)} aria-current={key === queue ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm font-semibold ${key === queue ? "border-brand bg-brand-soft text-brand" : "border-line bg-raised text-ink"}`}>
              {label}
            </Link>
          ))}
        </nav>
      )}
      {pilot&&view==="a-traiter"&&<Link href="/espace/courses/devis" className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-line bg-raised px-4 font-semibold text-brand"><span>Suivre mes devis et leurs échéances</span><span aria-hidden="true">→</span></Link>}
      <form role="search" className="flex gap-2">
        <input type="hidden" name="vue" value={view} />
        {queue !== "tout" && <input type="hidden" name="filtre" value={queue} />}
        <label htmlFor="q" className="sr-only">Rechercher une course</label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Référence, client, adresse…" maxLength={80}
          className="min-h-11 min-w-0 grow rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
        <button type="submit" className="min-h-11 rounded-xl bg-brand px-4 font-bold text-brand-ink">Rechercher</button>
      </form>
      {items.length === 0 ? (
        <p className="rounded-2xl bg-raised p-5 text-muted">{q ? "Aucune course ne correspond à ta recherche." : view === "a-traiter" ? QUEUE_EMPTY[queue] : EMPTY[view]}</p>
      ) : view !== "a-venir" ? (
        <ul className="flex flex-col gap-2">
          {items.map((b) => <li key={b.id}><Ride b={b} withDate now={now} /></li>)}
        </ul>
      ) : (
        <div className="flex flex-col gap-5">
          {[...items.reduce((m, b) => m.set(dayLabel(b.pickupAt), [...(m.get(dayLabel(b.pickupAt)) ?? []), b]), new Map<string, BookingSummary[]>())].map(([day, list]) => (
            <section key={day} className="flex flex-col gap-2">
              <h2 className="font-display text-lg font-bold first-letter:uppercase">{day}</h2>
              <ul className="flex flex-col gap-2">
                {list.map((b) => <li key={b.id}><Ride b={b} withDate={false} now={now} /></li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
      {(page > 1 || hasMore) && (
        <nav aria-label="Pages" className="flex items-center justify-between">
          {page > 1 ? <Link href={bookingQueueHref(view, queue, q, page - 1)} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">← Page précédente</Link> : <span />}
          <span className="text-sm text-muted">Page {page}</span>
          {hasMore ? <Link href={bookingQueueHref(view, queue, q, page + 1)} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Page suivante →</Link> : <span />}
        </nav>
      )}
    </>
  );
}

export default function RidesPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Mes courses</h1>
        <Link href="/espace/courses/nouvelle" className="flex min-h-11 items-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
          Nouvelle course
        </Link>
      </div>
      <Link href="/espace/courses/plateforme" className="-mt-3 self-end text-sm font-semibold text-brand underline">
        Ajouter une course d&apos;une plateforme
      </Link>
      <Suspense fallback={<RelaisLoader />}>
        <List searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
