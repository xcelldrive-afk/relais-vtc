/**
 * Absences du chauffeur (congés, indisponibilités), en jours entiers à l'heure de Paris.
 * Pendant une absence, sa page de réservation refuse les demandes (voir public-booking.ts).
 */
import { parisLocalToUtc, toParisLocal } from "@relais/shared";
import { withUser } from "@/lib/db";

export type AbsenceField = "start" | "end" | "label";
export class AbsenceInputError extends Error {
  constructor(public readonly field: AbsenceField) {
    super(`Absence : ${field}`);
    this.name = "AbsenceInputError";
  }
}

export type Absence = { id: string; startsAt: Date; endsAt: Date; label: string | null; firstDay: string; lastDay: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_DAYS = 93;

function nextDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}
const midnight = (day: string) => parisLocalToUtc(`${day}T00:00`);

export function parseAbsence(input: { start: string; end: string; label: string }, now: Date = new Date()): { startsAt: Date; endsAt: Date; label: string | null } {
  const start = input.start.trim();
  const end = input.end.trim() || start;
  const startsAt = DAY.test(start) ? midnight(start) : null;
  if (!startsAt || Number.isNaN(startsAt.getTime())) throw new AbsenceInputError("start");
  const endsAt = DAY.test(end) ? midnight(nextDay(end)) : null;
  const today = toParisLocal(now).slice(0, 10);
  if (!endsAt || end < start || end < today || endsAt.getTime() - startsAt.getTime() > MAX_DAYS * 86_400_000) throw new AbsenceInputError("end");
  const label = input.label.trim();
  if (label.length > 80) throw new AbsenceInputError("label");
  return { startsAt, endsAt, label: label || null };
}

type Row = { id: string; starts_at: string | Date; ends_at: string | Date; label: string | null };

/** Absences en cours et à venir. */
export async function listAbsences(driverId: string, now: Date = new Date()): Promise<Absence[]> {
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT id, starts_at, ends_at, label FROM app.unavailabilities
        WHERE driver_id = ${driverId} AND ends_at > ${now.toISOString()}::timestamptz ORDER BY starts_at LIMIT 50`,
  ]);
  return (rows as Row[]).map((r) => {
    const startsAt = new Date(r.starts_at);
    const endsAt = new Date(r.ends_at);
    return {
      id: r.id, startsAt, endsAt, label: r.label,
      firstDay: toParisLocal(startsAt).slice(0, 10),
      lastDay: toParisLocal(new Date(endsAt.getTime() - 1)).slice(0, 10),
    };
  });
}

export async function addAbsence(driverId: string, input: { start: string; end: string; label: string }, now: Date = new Date()): Promise<void> {
  const a = parseAbsence(input, now);
  await withUser(driverId, (sql) => [
    sql`INSERT INTO app.unavailabilities (driver_id, starts_at, ends_at, label)
        VALUES (${driverId}, ${a.startsAt.toISOString()}, ${a.endsAt.toISOString()}, ${a.label})`,
  ]);
}

export async function removeAbsence(driverId: string, id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const [rows] = await withUser(driverId, (sql) => [sql`DELETE FROM app.unavailabilities WHERE id = ${id} RETURNING id`]);
  return (rows as unknown[]).length > 0;
}
