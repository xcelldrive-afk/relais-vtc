/**
 * Agenda du chauffeur, semaine par semaine (lundi → dimanche, fuseau de Paris) : courses détenues ou roulées,
 * sans les annulées, avec la durée figée du trajet pour repérer les enchaînements trop serrés.
 */
import { toParisLocal } from "@relais/shared";
import { withUser } from "@/lib/db";
import { toSummary, type BookingSummary, type Row } from "./list";

export type AgendaRide = BookingSummary & { durationS: number | null };

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Instant UTC minuit d'une date de calendrier, ou null si la date n'existe pas. */
function calendarMs(v: string): number | null {
  const m = DAY.exec(v);
  if (!m) return null;
  const [y, mo, d] = m.slice(1).map(Number) as [number, number, number];
  const ms = Date.UTC(y, mo - 1, d);
  return iso(ms) === v ? ms : null;
}

const mondayOf = (ms: number) => ms - ((new Date(ms).getUTCDay() + 6) % 7) * 86_400_000;

/** Lundi de la semaine demandée (n'importe quel jour de la semaine), ou de la semaine en cours à Paris. */
export function parseWeek(v: string | undefined, now: Date = new Date()): string {
  const ms = v ? calendarMs(v) : null;
  if (ms !== null && v! >= "2020-01-01" && v! <= "2100-12-31") return iso(mondayOf(ms));
  return iso(mondayOf(calendarMs(toParisLocal(now).slice(0, 10))!));
}

export function weekDays(monday: string): string[] {
  const start = calendarMs(monday)!;
  return Array.from({ length: 7 }, (_, i) => iso(start + i * 86_400_000));
}

export async function listWeekRides(driverId: string, monday: string): Promise<AgendaRide[]> {
  if (calendarMs(monday) === null) return [];
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, pv.duration_s,
               c.full_name AS client_name, b.platform, b.file_number, b.owner_driver_id = ${driverId} AS is_owner,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_commission_bp
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE (b.owner_driver_id = ${driverId} OR b.assigned_driver_id = ${driverId})
          AND b.status <> 'cancelled'
          AND b.pickup_at >= (${monday}::date::timestamp AT TIME ZONE 'Europe/Paris')
          AND b.pickup_at <  ((${monday}::date + 7)::timestamp AT TIME ZONE 'Europe/Paris')
        ORDER BY b.pickup_at
        LIMIT 300`,
  ]);
  return (rows as (Row & { duration_s: number | string | null })[]).map((r) => ({
    ...toSummary(r),
    durationS: r.duration_s === null || r.duration_s === undefined ? null : Number(r.duration_s),
  }));
}

/**
 * Courses qui commencent avant la fin estimée de la précédente plus une marge.
 * Durée inconnue : defaultMin minutes supposées.
 */
export function flagTight(
  rides: { id: string; pickupAt: Date; durationS: number | null }[],
  marginMin = 15,
  defaultMin = 45,
): Set<string> {
  const sorted = [...rides].sort((a, b) => a.pickupAt.getTime() - b.pickupAt.getTime());
  const tight = new Set<string>();
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const free = prev.pickupAt.getTime() + ((prev.durationS ?? defaultMin * 60) + marginMin * 60) * 1000;
    if (sorted[i]!.pickupAt.getTime() < free) tight.add(sorted[i]!.id);
  }
  return tight;
}
