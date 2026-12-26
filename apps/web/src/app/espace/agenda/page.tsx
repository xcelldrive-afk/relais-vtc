import { formatEuros, toParisLocal } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { rideTitle, STATUS_LABELS, timeLabel } from "@/lib/booking-labels";
import { agendaRole, agendaRoleLabel, flagAbsenceConflicts, flagTight, listWeekRides, parseWeek, weekDays, type AgendaRide } from "@/lib/bookings/agenda";
import { getFeedState } from "@/lib/calendar/feed";
import { listAbsences } from "@/lib/drivers/absences";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { hasFullApp } from "@/lib/pilot-config";
import { Icon } from "@/components/icons";
import { btn, group, PageHead } from "@/components/ui";
import { AbsencesPanel } from "./absences-panel";
import { FeedPanel } from "./feed-panel";
import { ImportPanel } from "./import-panel";
import { getCalendarImport, listBusy, scheduleCalendarRefresh } from "@/lib/calendar/import";
import { busyByDay } from "@/lib/calendar/days";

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
  const pilot = hasFullApp(process.env);
  const days = weekDays(monday);
  const [rides, feed, absences, personal, busy] = await Promise.all([listWeekRides(id, monday, pilot), getFeedState(id), listAbsences(id), getCalendarImport(id).catch(() => undefined), listBusy(id, new Date(`${days[0]}T00:00:00Z`), new Date(Date.parse(`${days[6]}T00:00:00Z`) + 2 * 86_400_000))]);
  if (personal) scheduleCalendarRefresh(id);
  const privateHours = busyByDay(busy, days);
  const doubled = flagAbsenceConflicts(rides, busy.map((b) => ({ startsAt: b.start, endsAt: b.end })));
  const absentOn = (d: string) => absences.find((a) => a.firstDay <= d && d <= a.lastDay);
  const tight = flagTight(rides);
  const overlaps = flagAbsenceConflicts(rides, absences);
  const commitments = rides.filter(r => agendaRole(r) === "driving").length;
  const byDay = new Map<string, AgendaRide[]>(days.map((d) => [d, []]));
  for (const r of rides) byDay.get(toParisLocal(r.pickupAt).slice(0, 10))?.push(r);
  const total = rides.filter((r) => r.status !== "no_show").reduce((s, r) => s + r.totalCents, 0);
  return (
    <>
      <nav aria-label="Choisir la semaine" className="flex items-center justify-between gap-2 border-y border-line py-1.5">
        <Link href={`/espace/agenda?semaine=${shift(monday, -7)}`} aria-label="Semaine précédente" className="grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-sunken"><Icon name="back" /></Link>
        <p className="text-center font-display text-lg font-medium">{short(days[0]!)} – {short(days[6]!)}</p>
        <Link href={`/espace/agenda?semaine=${shift(monday, 7)}`} aria-label="Semaine suivante" className="grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-sunken"><Icon name="back" className="size-5 rotate-180" /></Link>
      </nav>
      {!days.includes(today) && (
        <Link href="/espace/agenda" className="self-center text-sm font-semibold text-brand underline">Revenir à cette semaine</Link>
      )}
      <section aria-label="Résumé de la semaine" className="grid gap-3">
        <dl className="flex flex-wrap gap-x-10 gap-y-4">
          <div><dt className="text-sm text-muted">À conduire</dt><dd className="font-display text-3xl font-medium tabular-nums">{commitments}</dd></div>
          <div><dt className="text-sm text-muted">Autres dossiers</dt><dd className="font-display text-3xl font-medium tabular-nums">{rides.length - commitments}</dd></div>
          <div><dt className="text-sm text-muted">Montant des dossiers</dt><dd className="font-display text-3xl font-medium tabular-nums">{formatEuros(total)}</dd></div>
        </dl>
        <details className="text-sm text-muted"><summary className="min-h-11 w-fit cursor-pointer content-center font-medium text-ink">Comment lire ces chiffres</summary>
          <p>Le montant exclut les clients absents et ne représente pas les revenus encaissés. Les dossiers délégués, en recherche, provisoires et clos restent visibles, mais ne sont pas comptés dans les alertes d’enchaînement.</p>
        </details>
        {rides.length >= 300 && <p className="rounded-xl bg-accent-soft p-2 text-sm">Affichage limité aux 300 premiers dossiers ; vérification incomplète.</p>}
      </section>
      {tight.size > 0 && (
        <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm">
          {tight.size === 1 ? "Une course démarre" : `${tight.size} courses démarrent`} avant la fin estimée d’un autre engagement + 15 minutes de marge. Vérifie les horaires et le temps de trajet entre deux prises en charge.
        </p>
      )}
      {overlaps.size > 0 && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm font-semibold">Absence et créneau de conduite (marge comprise) se chevauchent : vérifie {overlaps.size === 1 ? "ce dossier" : "ces dossiers"} avant le départ.</p>}
      {doubled.size > 0 && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm font-semibold">{doubled.size === 1 ? "Une course tombe" : `${doubled.size} courses tombent`} sur un rendez-vous privé, marge comprise.</p>}
      <div className="flex flex-col">
        {days.map((d) => {
          const items = byDay.get(d)!;
          const away = absentOn(d);
          return (
            <section key={d} aria-labelledby={`j-${d}`} className="grid gap-3 border-t border-hairline py-5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
              <h2 id={`j-${d}`} className={`text-lg leading-6 first-letter:uppercase sm:pt-3 ${d === today ? "text-brand" : items.length ? "" : "text-muted"}`}>
                {dayTitle(d)}{d === today && <span className="block text-sm">Aujourd&apos;hui</span>}
              </h2>
              <div className="grid min-w-0 content-start gap-2">
              {away && (
                <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold">Absent{away.label ? ` · ${away.label}` : ""} : pas de réservation en ligne</p>
              )}
              {privateHours.get(d) && <p className="rounded-xl bg-sunken px-3 py-2 text-sm">Rendez-vous privé : <span className="tabular-nums">{privateHours.get(d)!.join(", ")}</span></p>}
              {items.length === 0 ? (
                away ? null : <p className="text-sm text-muted sm:pt-3">Aucune course</p>
              ) : (
                <ul className={group}>
                  {items.map((r) => (
                    <li key={r.id}>
                      <Link href={`/espace/courses/${r.id}`} className={`grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 px-4 py-3 hover:bg-sunken sm:grid-cols-[auto_minmax(0,1fr)_auto] ${tight.has(r.id) || overlaps.has(r.id) || doubled.has(r.id) ? "bg-accent-soft/60" : ""}`}>
                        <span className="flex flex-col">
                          <span className="font-display text-lg font-medium leading-6 tabular-nums">{timeLabel(r.pickupAt)}</span>
                          <span className="text-xs text-muted">{minutes(r.durationS) ? `${minutes(r.durationS)} min` : "durée ?"}</span>
                        </span>
                        <span className="flex min-w-0 grow flex-col">
                          <span className="break-words font-medium leading-6">{rideTitle(r)}</span>
                          <span className="break-words text-sm text-muted">{r.pickupAddress} → {r.dropoffAddress}</span>
                          {agendaRoleLabel(r) && <span className="text-xs font-semibold text-brand">{agendaRoleLabel(r)}</span>}
                          {overlaps.has(r.id) && <span className="text-xs font-semibold text-ink">Chevauche une absence</span>}
                          {tight.has(r.id) && <span className="text-xs font-semibold text-ink">Enchaînement serré</span>}
                        </span>
                        <span className="col-start-2 flex flex-wrap items-center justify-between gap-1 sm:col-start-auto sm:flex-col sm:items-end">
                          <span className="font-medium leading-6 tabular-nums">{formatEuros(r.totalCents)}</span>
                          <span className="text-sm text-muted">{STATUS_LABELS[r.status] ?? r.status}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              </div>
            </section>
          );
        })}
      </div>
      <AbsencesPanel items={absences.map((a) => ({ id: a.id, firstDay: a.firstDay, lastDay: a.lastDay, label: a.label }))} today={today} />
      {personal !== undefined && <ImportPanel state={personal ? { source: personal.source, blockOnline: personal.blockOnline, readAt: personal.readAt?.toISOString() ?? null, failing: personal.failing } : null} />}
      <FeedPanel state={feed ? { createdAt: feed.createdAt.toISOString(), lastReadAt: feed.lastReadAt?.toISOString() ?? null } : null} />
    </>
  );
}

export default function AgendaPage({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <PageHead title="Mon agenda" actions={<>
        <Link href="/espace/courses/nouvelle" className={btn.primary}><Icon name="plus" />Nouvelle course</Link>
        {hasFullApp(process.env) && <Link href="/espace/agenda/disponibilites" className={btn.secondary}>Mes créneaux</Link>}
      </>} />
      <Suspense fallback={<RelaisLoader />}>
        <Week searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
