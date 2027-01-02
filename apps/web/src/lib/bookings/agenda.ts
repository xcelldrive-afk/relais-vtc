/**
 * Agenda du chauffeur, semaine par semaine (lundi → dimanche, fuseau de Paris) : courses détenues ou roulées,
 * sans les annulées, avec la durée figée du trajet pour repérer les enchaînements trop serrés.
 */
import { toParisLocal } from "@relais/shared";
import { withUser } from "@/lib/db";
import { toSummary, type BookingSummary, type Row } from "./list";

export type AgendaRide = BookingSummary & { durationS: number | null; drivenByMe?: boolean; networkPending?: boolean };
type Engagement = { status?: string; drivenByMe?: boolean; networkPending?: boolean };
type TimedRide = Engagement & { id: string; pickupAt: Date; durationS: number | null };
export type AgendaRole = "driving" | "delegated" | "network" | "provisional" | "closed" | "unknown";

/** Le dossier reste visible même lorsqu'il ne constitue pas un engagement de conduite. */
export function agendaRole(r: Engagement): AgendaRole {
  if (["completed", "cancelled", "no_show"].includes(r.status ?? "")) return "closed";
  if (["draft", "quoted"].includes(r.status ?? "")) return "provisional";
  if (r.networkPending) return "network";
  if (r.drivenByMe === false) return "delegated";
  if (["confirmed", "accepted", "en_route", "arrived", "on_board"].includes(r.status ?? "")) return "driving";
  return "unknown";
}

export function agendaRoleLabel(r: Engagement): string | null {
  switch (agendaRole(r)) {
    case "network": return "Recherche chauffeur";
    case "delegated": return "Confiée à un collègue";
    case "provisional": return "Non confirmée";
    case "unknown": return "Engagement à vérifier";
    default: return null;
  }
}
const occupies = (r: Engagement) => agendaRole(r) === "driving" || (r.status === undefined && !r.networkPending && r.drivenByMe !== false);
const rideSeconds = (r: TimedRide, defaultMin: number) => r.durationS !== null && Number.isFinite(r.durationS) && r.durationS >= 0 ? r.durationS : defaultMin * 60;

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

export async function listWeekRides(driverId: string, monday: string, pilot = false): Promise<AgendaRide[]> {
  if (calendarMs(monday) === null) return [];
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, pv.duration_s,
               c.full_name AS client_name, b.platform, b.file_number, b.owner_driver_id = ${driverId} AS is_owner,
               COALESCE(b.assigned_driver_id, b.owner_driver_id) = ${driverId} AS driven_by_me,
               (${pilot}::boolean AND b.status='confirmed' AND b.assigned_driver_id IS NULL AND app.booking_network_requested(b.id) IS TRUE) AS network_pending,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_commission_bp
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE (b.owner_driver_id = ${driverId} OR b.assigned_driver_id = ${driverId})
          AND b.status <> 'cancelled'
          AND b.pickup_at >= (${monday}::date::timestamp AT TIME ZONE 'Europe/Paris')
          AND b.pickup_at <  ((${monday}::date + 7)::timestamp AT TIME ZONE 'Europe/Paris')
        ORDER BY b.pickup_at, b.id
        LIMIT 300`,
  ]);
  return (rows as (Row & { duration_s: number | string | null; driven_by_me?: boolean; network_pending?: boolean })[]).map((r) => ({
    ...toSummary(r),
    ...(typeof r.driven_by_me === "boolean" ? { drivenByMe: r.driven_by_me } : {}),
    ...(r.network_pending === true ? { networkPending: true } : {}),
    durationS: r.duration_s === null || r.duration_s === undefined ? null : Number(r.duration_s),
  }));
}

/**
 * Courses qui commencent avant la fin estimée de la précédente plus une marge.
 * Durée inconnue : defaultMin minutes supposées.
 */
export function flagTight(rides: TimedRide[], marginMin = 15, defaultMin = 45): Set<string> {
  const sorted = rides.filter(r => occupies(r) && Number.isFinite(+r.pickupAt)).sort((a, b) => +a.pickupAt - +b.pickupAt || a.id.localeCompare(b.id));
  const tight = new Set<string>();
  let latestEnd = -Infinity;
  for (const ride of sorted) {
    const start = +ride.pickupAt;
    if (start < latestEnd) tight.add(ride.id);
    // Garder la fin la plus tardive, même quand une course courte est imbriquée.
    latestEnd = Math.max(latestEnd, start + (rideSeconds(ride, defaultMin) + marginMin * 60) * 1000);
  }
  return tight;
}

/** Signal indicatif, sans modifier la réservation ni l'absence. */
export function flagAbsenceConflicts(rides: TimedRide[], absences: readonly { startsAt: Date; endsAt: Date }[]): Set<string> {
  return new Set(rides.filter(r => occupies(r) && absences.some(a =>
    +r.pickupAt < +a.endsAt && +r.pickupAt + (rideSeconds(r, 45) + 15 * 60) * 1000 > +a.startsAt,
  )).map(r => r.id));
}
