/**
 * Retard annoncé du client (vol, train). L'attente avant « client absent » repart de la nouvelle arrivée.
 * La base contrôle tout (0088) : chauffeurs de la course ou lien du client, 6 h au plus, jamais raccourci par un chauffeur.
 */
import "server-only";
import { parisLocalToUtc } from "@relais/shared";
import { sqlOwner, withUser } from "@/lib/db";

export type DelayReason = "time" | "limit" | "not_found" | "closed";
export class DelayError extends Error {
  constructor(public readonly reason: DelayReason) {
    super(`Retard : ${reason}`);
    this.name = "DelayError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{24}$/;
const REASONS: Record<string, DelayReason> = { "22023": "time", P0088: "limit", P0002: "not_found", P0001: "closed" };

function fail(e: unknown): never {
  const reason = REASONS[(e as { code?: string }).code ?? ""];
  if (reason) throw new DelayError(reason);
  throw e;
}

function arrival(local: string): string {
  const at = parisLocalToUtc(local.trim());
  if (!at || Number.isNaN(at.getTime())) throw new DelayError("time");
  return at.toISOString();
}

export async function reportDelay(driverId: string, bookingId: string, local: string): Promise<void> {
  const until = arrival(local);
  if (!UUID.test(bookingId)) throw new DelayError("not_found");
  try {
    await withUser(driverId, (sql) => [sql`SELECT app.report_client_delay(${bookingId}, ${until})`]);
  } catch (e) {
    fail(e);
  }
}

export async function reportDelayByClient(token: string, local: string): Promise<void> {
  const until = arrival(local);
  if (!TOKEN.test(token)) throw new DelayError("not_found");
  try {
    await sqlOwner()`SELECT app.public_report_delay(${token}, ${until})`;
  } catch (e) {
    fail(e);
  }
}

/** Retard déjà annoncé, lu avec le lien du client. `available` : faux tant que la migration 0088 n'est pas appliquée. */
export async function getPublicDelay(token: string): Promise<{ available: boolean; until: Date | null }> {
  if (!TOKEN.test(token)) return { available: false, until: null };
  try {
    const rows = (await sqlOwner()`SELECT app.public_client_delay(${token}) AS until`) as { until: string | Date | null }[];
    const until = rows[0]?.until;
    return { available: true, until: until ? new Date(until) : null };
  } catch (e) {
    if ((e as { code?: string }).code === "42883") return { available: false, until: null };
    throw e;
  }
}
