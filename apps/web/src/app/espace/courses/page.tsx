import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { dayLabel, STATUS_LABELS, timeLabel } from "@/lib/booking-labels";
import { listUpcomingBookings, type BookingSummary } from "@/lib/bookings/list";
import { driverIdOrRedirect } from "@/lib/driver-guard";

export const metadata: Metadata = { title: "Mes courses" };

async function List() {
  await connection();
  const id = await driverIdOrRedirect();
  const bookings = await listUpcomingBookings(id);
  if (bookings.length === 0) return <p className="rounded-2xl bg-raised p-5 text-muted">Aucune course à venir.</p>;
  const groups = new Map<string, BookingSummary[]>();
  for (const b of bookings) {
    const k = dayLabel(b.pickupAt);
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  return (
    <div className="flex flex-col gap-5">
      {[...groups].map(([day, items]) => (
        <section key={day} className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-bold first-letter:uppercase">{day}</h2>
          <ul className="flex flex-col gap-2">
            {items.map((b) => (
              <li key={b.id}>
                <Link href={`/espace/courses/${b.id}`} className="flex items-center gap-4 rounded-2xl bg-raised p-4 hover:bg-sunken">
                  <span className="font-display text-xl font-bold tabular-nums">{timeLabel(b.pickupAt)}</span>
                  <span className="flex min-w-0 grow flex-col">
                    <span className="truncate font-semibold">{b.clientName ?? "Client"}</span>
                    <span className="truncate text-sm text-muted">
                      {b.pickupAddress} → {b.dropoffAddress}
                    </span>
                  </span>
                  <span className="flex flex-col items-end">
                    <span className="font-semibold tabular-nums">{formatEuros(b.totalCents)}</span>
                    <span className="text-xs text-muted">{STATUS_LABELS[b.status] ?? b.status}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function RidesPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Mes courses</h1>
        <Link href="/espace/courses/nouvelle" className="flex min-h-11 items-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
          Nouvelle course
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <List />
      </Suspense>
    </main>
  );
}
