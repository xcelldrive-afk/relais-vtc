import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { dayLabel, STATUS_LABELS, timeLabel, rideTitle } from "@/lib/booking-labels";
import { listBookingsView, parsePage, parseView, type BookingSummary, type BookingView } from "@/lib/bookings/list";
import { driverIdOrRedirect } from "@/lib/driver-guard";

export const metadata: Metadata = { title: "Mes courses" };

type Search = { vue?: string; q?: string; page?: string; rendue?: string };

const TABS: [BookingView, string][] = [["a-venir", "À venir"], ["a-traiter", "À traiter"], ["passees", "Passées"]];
const EMPTY: Record<BookingView, string> = {
  "a-venir": "Aucune course à venir.",
  "a-traiter": "Rien à traiter : pas de demande à confirmer ni de devis en attente.",
  passees: "Aucune course passée.",
};

const href = (view: BookingView, q: string, page = 1) => {
  const p = new URLSearchParams({ vue: view });
  if (q) p.set("q", q);
  if (page > 1) p.set("page", String(page));
  return `/espace/courses?${p}`;
};

function Ride({ b, withDate }: { b: BookingSummary; withDate: boolean }) {
  return (
    <Link href={`/espace/courses/${b.id}`} className="flex items-center gap-4 rounded-2xl bg-raised p-4 hover:bg-sunken">
      <span className="flex flex-col">
        <span className="font-display text-xl font-bold tabular-nums">{timeLabel(b.pickupAt)}</span>
        {withDate && <span className="text-xs text-muted">{new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "2-digit" }).format(b.pickupAt)}</span>}
      </span>
      <span className="flex min-w-0 grow flex-col">
        <span className="truncate font-semibold">{rideTitle(b)}</span>
        <span className="truncate text-sm text-muted">{b.pickupAddress} → {b.dropoffAddress}</span>
      </span>
      <span className="flex flex-col items-end">
        <span className="font-semibold tabular-nums">{formatEuros(b.totalCents)}</span>
        <span className="text-xs text-muted">{STATUS_LABELS[b.status] ?? b.status}</span>
      </span>
    </Link>
  );
}

async function List({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const sp = await searchParams;
  const view = parseView(sp.vue);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = parsePage(sp.page);
  const { items, hasMore } = await listBookingsView(id, { view, q, page });
  return (
    <>
      {sp.rendue && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          Course rendue : ton collègue est prévenu.{sp.rendue === "tardive" && " Elle est dans moins de 24 h, appelle-le aussi."}
        </p>
      )}
      <nav aria-label="Vues" className="grid grid-cols-3 gap-1 rounded-2xl bg-sunken p-1">
        {TABS.map(([v, label]) => (
          <Link key={v} href={href(v, q)} aria-current={v === view ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold ${v === view ? "bg-raised text-ink shadow-sm" : "text-muted"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <form role="search" className="flex gap-2">
        <input type="hidden" name="vue" value={view} />
        <label htmlFor="q" className="sr-only">Rechercher une course</label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Référence, client, adresse…" maxLength={80}
          className="min-h-11 grow rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
        <button type="submit" className="min-h-11 rounded-xl bg-brand px-4 font-bold text-brand-ink">Rechercher</button>
      </form>
      {items.length === 0 ? (
        <p className="rounded-2xl bg-raised p-5 text-muted">{q ? "Aucune course ne correspond à ta recherche." : EMPTY[view]}</p>
      ) : view === "passees" ? (
        <ul className="flex flex-col gap-2">
          {items.map((b) => <li key={b.id}><Ride b={b} withDate /></li>)}
        </ul>
      ) : (
        <div className="flex flex-col gap-5">
          {[...items.reduce((m, b) => m.set(dayLabel(b.pickupAt), [...(m.get(dayLabel(b.pickupAt)) ?? []), b]), new Map<string, BookingSummary[]>())].map(([day, list]) => (
            <section key={day} className="flex flex-col gap-2">
              <h2 className="font-display text-lg font-bold first-letter:uppercase">{day}</h2>
              <ul className="flex flex-col gap-2">
                {list.map((b) => <li key={b.id}><Ride b={b} withDate={false} /></li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
      {(page > 1 || hasMore) && (
        <nav aria-label="Pages" className="flex items-center justify-between">
          {page > 1 ? <Link href={href(view, q, page - 1)} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">← Plus récentes</Link> : <span />}
          <span className="text-sm text-muted">Page {page}</span>
          {hasMore ? <Link href={href(view, q, page + 1)} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Plus anciennes →</Link> : <span />}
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
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <List searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
