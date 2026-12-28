/** Compteurs d'acquisition (migration 0116). Une panne ici ne doit jamais gêner une visite ni une demande. */
import "server-only";
import { sqlOwner, withUser } from "@/lib/db";
import { VISIT_SOURCES, type VisitSource } from "@/lib/visit-source";

const PAGE = /^\/[a-z0-9/-]{0,99}$/;
export function readVisit(source: unknown, page: unknown): { source: VisitSource; page: string } | null {
  return typeof source === "string" && (VISIT_SOURCES as readonly string[]).includes(source) && typeof page === "string" && PAGE.test(page) ? { source: source as VisitSource, page } : null;
}
export async function countVisit(v: { source: VisitSource; page: string }): Promise<void> {
  await sqlOwner()`SELECT app.count_visit(${v.source}, ${v.page})`;
}
export async function noteBookingVisit(reference: string, source: unknown, page: unknown): Promise<void> {
  const v = readVisit(source, page) ?? { source: "inconnu" as const, page: "/" };
  try { await sqlOwner()`SELECT app.note_booking_visit(${reference}, ${v.source}, ${v.page})`; } catch { console.error("[acquisition] demande non notée"); }
}

export type AcquisitionRow = { source: VisitSource; page: string; arrivals: number; requests: number; confirmed: number };
export type Totals = { arrivals: number; requests: number; confirmed: number };
export const PERIODS = [7, 28, 90] as const;
/** `null` : la mise à jour 0116 n'est pas encore faite sur cette base. */
export async function readAcquisition(adminId: string, days: number): Promise<AcquisitionRow[] | null> {
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_acquisition(${days})`]);
    return (rows as Record<string, unknown>[]).map((r) => ({ source: r.source as VisitSource, page: String(r.page), arrivals: Number(r.arrivals), requests: Number(r.requests), confirmed: Number(r.confirmed) }));
  } catch (e) {
    if ((e as { code?: string }).code === "42883") return null;
    throw e;
  }
}
export function groupRows<K extends string>(rows: AcquisitionRow[], key: (r: AcquisitionRow) => K): [K, Totals][] {
  const m = new Map<K, Totals>();
  for (const r of rows) { const t = m.get(key(r)) ?? { arrivals: 0, requests: 0, confirmed: 0 }; t.arrivals += r.arrivals; t.requests += r.requests; t.confirmed += r.confirmed; m.set(key(r), t); }
  return [...m].sort((a, b) => b[1].requests - a[1].requests || b[1].arrivals - a[1].arrivals);
}
/** « 4,2 % », ou un tiret : pas de taux sur zéro arrivée, ni quand les demandes dépassent les arrivées comptées. */
export const rate = (t: Totals): string => t.arrivals === 0 || t.requests > t.arrivals ? "–" : `${(Math.round((t.requests / t.arrivals) * 1000) / 10).toLocaleString("fr-FR")}\u00a0%`;
