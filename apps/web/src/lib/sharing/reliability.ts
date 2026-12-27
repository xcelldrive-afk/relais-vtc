/**
 * Fiabilité des chauffeurs sur 12 mois (faits seulement, aucune note inventée) et désistement d'un collègue.
 */
import { withUser } from "@/lib/db";

export type Reliability = { taken: number; completed: number; withdrawn: number; lateWithdrawn: number; lateArrivals: number };

type Row = { taken: string | number; completed: string | number; withdrawn: string | number; late_withdrawn: string | number; late_arrivals: string | number };

const toReliability = (r: Row): Reliability => ({
  taken: Number(r.taken),
  completed: Number(r.completed),
  withdrawn: Number(r.withdrawn),
  lateWithdrawn: Number(r.late_withdrawn),
  lateArrivals: Number(r.late_arrivals),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** « 6 courses faites pour des collègues · 1 désistement · 2 retards » ; « Nouveau sur le réseau » sans historique. */
export function reliabilityLabel(r: Reliability): string {
  if (r.taken === 0) return "Nouveau sur le réseau";
  const parts = [
    r.completed === 0 ? "Aucune course terminée pour des collègues pour l'instant" : plural(r.completed, "course faite", "courses faites") + " pour des collègues",
  ];
  if (r.withdrawn === 0) parts.push("aucun désistement");
  else parts.push(plural(r.withdrawn, "désistement", "désistements") + (r.lateWithdrawn > 0 ? ` dont ${plural(r.lateWithdrawn, "tardif", "tardifs")}` : ""));
  if (r.lateArrivals > 0) parts.push(plural(r.lateArrivals, "retard", "retards"));
  return parts.join(" · ");
}

/** Fiabilité de plusieurs chauffeurs en une requête (vide si le chauffeur connecté n'est pas vérifié). */
export async function getReliability(userId: string, driverIds: string[]): Promise<Map<string, Reliability>> {
  const ids = [...new Set(driverIds.filter((id) => UUID.test(id)))];
  if (ids.length === 0) return new Map();
  const [rows] = await withUser(userId, (sql) => [
    sql`SELECT d.id, r.* FROM unnest(${ids}::uuid[]) AS d(id) CROSS JOIN LATERAL app.driver_reliability(d.id) r`,
  ]);
  return new Map((rows as (Row & { id: string })[]).map((r) => [r.id, toReliability(r)]));
}

/** Fiabilité du collègue qui a pris une de mes courses. */
export async function getTakerReliability(userId: string, bookingId: string): Promise<Reliability | null> {
  if (!UUID.test(bookingId)) return null;
  const [rows] = await withUser(userId, (sql) => [
    sql`SELECT r.* FROM app.shares s CROSS JOIN LATERAL app.driver_reliability(s.accepted_by) r
        WHERE s.booking_id = ${bookingId} AND s.status = 'accepted' AND s.from_driver_id = ${userId}`,
  ]);
  const r = (rows as Row[])[0];
  return r ? toReliability(r) : null;
}

export class WithdrawError extends Error {
  constructor(public readonly reason: "not_found" | "closed" | "reason") {
    super(`Désistement refusé : ${reason}`);
    this.name = "WithdrawError";
  }
}

/** Le collègue rend une course qu'il a prise ; la base prévient le détenteur. */
export async function withdrawRide(userId: string, bookingId: string, reason: string): Promise<{ late: boolean }> {
  if (!UUID.test(bookingId)) throw new WithdrawError("not_found");
  const clean = reason.replace(/\s+/g, " ").trim();
  if (clean.length > 200) throw new WithdrawError("reason");
  try {
    const [rows] = await withUser(userId, (sql) => [sql`SELECT late FROM app.withdraw_share(${bookingId}, ${clean || null})`]);
    return { late: Boolean((rows as { late: boolean }[])[0]?.late) };
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0002") throw new WithdrawError("not_found");
    if (code === "P0001") throw new WithdrawError("closed");
    if (code === "22023") throw new WithdrawError("reason");
    throw e;
  }
}
