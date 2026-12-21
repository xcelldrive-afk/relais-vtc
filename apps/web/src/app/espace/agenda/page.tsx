import { formatEuros, toParisLocal } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { rideTitle, STATUS_LABELS, timeLabel } from "@/lib/booking-labels";
import { flagTight, listWeekRides, parseWeek, weekDays, type AgendaRide } from "@/lib/bookings/agenda";
import { getFeedState } from "@/lib/calendar/feed";
import { listAbsences } from "@/lib/drivers/absences";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { isDriverPilot } from "@/lib/pilot-config";
import { AbsencesPanel } from "./absences-panel";
import { FeedPanel } from "./feed-panel";

export const metadata: Metadata = { title: "Mon agenda" };

const shift = (monday: string, days: number) => new Date(Date.parse(`${monday}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const dayTitle = (d: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${d}T12:00:00Z`));
const short = (d: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${d}T12:00:00Z`));
const minutes = (s: number | null) => (s === null ? null : Math.max(1, Math.round(s / 60)));

async function Week({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const monday = parseWeek((await searchParams).semaine);
  const today = toParisLocal(new Date()).slice(0, 10);
  const days = weekDays(monday);
  const [rides, feed, absences] = await Promise.all([listWeekRides(id, monday), getFeedState(id), listAbsences(id)]);
  const absentOn = (d: string) => absences.find((a) => a.firstDay <= d && d <= a.lastDay);
  const tight = flagTight(rides);
  const byDay = new Map<string, AgendaRide[]>(days.map((d) => [d, []]));
  for (const r of rides) byDay.get(toParisLocal(r.pickupAt).slice(0, 10))?.push(r);
  const total = rides.filter((r) => r.status !== "no_show").reduce((s, r) => s + r.totalCents, 0);
  return (
    <>
      {isDriverPilot(process.env) && (
        <Link href="/espace/agenda/disponibilites" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold text-brand">
          Mes créneaux disponibles
        </Link>
      )}
      <nav aria-label="Choisir la semaine" className="flex items-center justify-between gap-2">
        <Link href={`/espace/agenda?semaine=${shift(monday, -7)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">← Précédente</Link>
        <p className="text-center font-semibold">{short(days[0]!)} – {short(days[6]!)}</p>
        <Link href={`/espace/agenda?semaine=${shift(monday, 7)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Suivante →</Link>
      </nav>
      {!days.includes(today) && (
        <Link href="/espace/agenda" className="self-center text-sm font-semibold text-brand underline">Revenir à cette semaine</Link>
      )}
      <p className="text-sm text-muted">
        {rides.length === 0 ? "Aucune course cette semaine." : `${rides.length} course${rides.length > 1 ? "s" : ""} · ${formatEuros(total)}`}
      </p>
      {tight.size > 0 && (
        <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm">
          {tight.size === 1 ? "Une course démarre" : `${tight.size} courses démarrent`} moins de 15 minutes après la fin estimée de la précédente. Vérifie que tu as le temps, ou partage-la à un collègue.
        </p>
      )}
      <div className="flex flex-col gap-4">
        {days.map((d) => {
          const items = byDay.get(d)!;
          const away = absentOn(d);
          return (
            <section key={d} aria-labelledby={`j-${d}`} className="flex flex-col gap-2">
              <h2 id={`j-${d}`} className={`font-display text-lg font-bold first-letter:uppercase ${d === today ? "text-brand" : ""}`}>
                {dayTitle(d)}{d === today ? " · aujourd'hui" : ""}
              </h2>
              {away && (
                <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold">Absent{away.label ? ` · ${away.label}` : ""} : pas de réservation en ligne</p>
              )}
              {items.length === 0 ? (
                away ? null : <p className="text-sm text-muted">Libre</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {items.map((r) => (
                    <li key={r.id}>
                      <Link href={`/espace/courses/${r.id}`} className={`flex items-center gap-4 rounded-2xl bg-raised p-4 hover:bg-sunken ${tight.has(r.id) ? "ring-2 ring-accent" : ""}`}>
                        <span className="flex flex-col">
                          <span className="font-display text-xl font-bold tabular-nums">{timeLabel(r.pickupAt)}</span>
                          <span className="text-xs text-muted">{minutes(r.durationS) ? `${minutes(r.durationS)} min` : "durée ?"}</span>
                        </span>
                        <span className="flex min-w-0 grow flex-col">
                          <span className="truncate font-semibold">{rideTitle(r)}</span>
                          <span className="truncate text-sm text-muted">{r.pickupAddress} → {r.dropoffAddress}</span>
                          {tight.has(r.id) && <span className="text-xs font-semibold text-ink">Enchaînement serré</span>}
                        </span>
                        <span className="flex flex-col items-end">
                          <span className="font-semibold tabular-nums">{formatEuros(r.totalCents)}</span>
                          <span className="text-xs text-muted">{STATUS_LABELS[r.status] ?? r.status}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <AbsencesPanel items={absences.map((a) => ({ id: a.id, firstDay: a.firstDay, lastDay: a.lastDay, label: a.label }))} today={today} />
      <FeedPanel state={feed ? { createdAt: feed.createdAt.toISOString(), lastReadAt: feed.lastReadAt?.toISOString() ?? null } : null} />
    </>
  );
}

export default function AgendaPage({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Mon agenda</h1>
        <Link href="/espace/courses/nouvelle" className="flex min-h-11 items-center rounded-xl bg-brand px-4 font-bold text-brand-ink">Nouvelle course</Link>
      </div>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Week searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
