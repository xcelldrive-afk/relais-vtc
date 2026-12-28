import "server-only";
import { DEPARTMENTS, normalizePhone, REGIONS, type OptionKind } from "@relais/shared";
import { withUser } from "@/lib/db";
import type { External } from "./orders";
import type { Near } from "./near";
import { ORDER_OPTIONS } from "./pricing";

export type OfferState = "offered" | "accepted" | "declined" | "released" | "closed";
export type AdminOrder = {
  id: string; reference: string; token: string; status: "searching" | "assigned" | "external" | "done" | "cancelled"; cancelledBy: "client" | "xcell" | null; clientName: string; phone: string; email: string | null; message: string | null;
  pickup: string; dropoff: string; pickupLon: number; pickupLat: number; pickupAt: Date; createdAt: Date; passengers: number; luggage: number; vehicle: string; options: Partial<Record<OptionKind, number>>; totalCents: number; distanceM: number;
  external: External | null; driver: string | null; offers: { slug: string; company: string; phone: string | null; km: number | null; status: OfferState }[];
};
const missing = (e: unknown) => (e as { code?: string }).code === "42883";

export async function listOrders(adminId: string, id?: string): Promise<AdminOrder[] | null> {
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT app.admin_orders(${id ?? null}::uuid) AS list`]);
    return ((rows as { list: (Omit<AdminOrder, "pickupAt" | "createdAt"> & { pickupAt: string; createdAt: string })[] }[])[0]?.list ?? []).map((o) => ({ ...o, pickupAt: new Date(o.pickupAt), createdAt: new Date(o.createdAt) }));
  } catch (e) { if (missing(e)) return null; throw e; }
}

export class OrderAdminError extends Error {
  constructor(message: string) { super(message); this.name = "OrderAdminError"; }
}
const MESSAGES: Record<string, string> = { P0118: "Cette course est déjà attribuée ou close.", "23514": "Une valeur est hors des limites permises." };
async function act(adminId: string, run: Parameters<typeof withUser>[1]) {
  try { return await withUser(adminId, run); } catch (e) {
    const { code, message } = e as { code?: string; message?: string };
    if (code === "22023") throw new OrderAdminError(`${message ?? "Saisie à revoir"}.`);
    if (code && MESSAGES[code]) throw new OrderAdminError(MESSAGES[code]);
    throw e;
  }
}

export async function offerOrderTo(adminId: string, orderId: string, near: Near[] | { slug: string }[], check: boolean): Promise<number> {
  const [rows] = await act(adminId, (sql) => [sql`SELECT app.admin_offer_order(${orderId}::uuid, ${JSON.stringify(near)}::jsonb, ${check}::boolean) AS n`]);
  return Number((rows as { n: number }[])[0]?.n ?? 0);
}
export async function setExternal(adminId: string, orderId: string, e: { company: string; phone: string; vehicle: string; plate: string }, checked: boolean): Promise<void> {
  const phone = normalizePhone(e.phone);
  if (!phone) throw new OrderAdminError("Indique un numéro de téléphone valide.");
  await act(adminId, (sql) => [sql`SELECT app.admin_external_order(${orderId}::uuid, ${JSON.stringify({ ...e, phone })}::jsonb, ${checked}::boolean)`]);
}
export async function cancelOrder(adminId: string, orderId: string): Promise<void> { await act(adminId, (sql) => [sql`SELECT app.admin_cancel_order(${orderId}::uuid)`]); }

export type ZoneRow = { zone: string; base_cents: number; per_km_cents: number; per_min_cents: number; minimum_cents: number; night_pct: number; night_from: number; night_to: number; sunday_pct: number; van_pct: number; options: Partial<Record<OptionKind, number>> };
export type OrderSettings = { open: boolean; near_h: number; far_h: number; radius_km: number };
export async function readZones(adminId: string): Promise<{ settings: OrderSettings; zones: ZoneRow[] } | null> {
  try { const [rows] = await withUser(adminId, (sql) => [sql`SELECT app.admin_zone_tariffs() AS z`]); return (rows as { z: { settings: OrderSettings; zones: ZoneRow[] } }[])[0]!.z; } catch (e) { if (missing(e)) return null; throw e; }
}
export const zoneName = (zone: string): string => zone === "france" ? "France entière" : zone.startsWith("region:") ? REGIONS.find((r) => r.slug === zone.slice(7))?.name ?? zone : `${DEPARTMENTS.find((d) => d.code === zone.slice(4))?.name ?? zone} (${zone.slice(4)})`;
export const isZone = (zone: string): boolean => zone === "france" || REGIONS.some((r) => `region:${r.slug}` === zone) || DEPARTMENTS.some((d) => `dep:${d.code}` === zone);

/** « 1,85 » → 185. null si ce n'est pas un montant. */
export function toCents(raw: string): number | null {
  const m = /^(\d{1,4})(?:[.,](\d{1,2}))?$/.exec(raw.replace(/[\s€]/g, ""));
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}
/** Lit le formulaire d'un tarif. Un champ d'option vide : option non proposée. */
export function readZoneForm(get: (name: string) => string): ZoneRow | string {
  const zone = get("zone"), money: Record<string, number> = {};
  if (!isZone(zone)) return "Choisis une zone dans la liste.";
  for (const [name, label] of [["base", "la prise en charge"], ["km", "le prix au kilomètre"], ["minimum", "le minimum de course"]] as const) {
    const c = toCents(get(name)); if (c === null) return `Indique ${label}, par exemple 2,10.`; money[name] = c;
  }
  if (money.km === 0) return "Le prix au kilomètre ne peut pas être à zéro.";
  if (money.minimum! < 100) return "Le minimum de course est d’au moins 1 €.";
  const min = get("min").trim() === "" ? 0 : toCents(get("min"));
  if (min === null) return "Le prix à la minute n’est pas lisible.";
  const whole = (name: string, max: number) => { const n = get(name).trim() === "" ? 0 : Number(get(name)); return Number.isInteger(n) && n >= 0 && n <= max ? n : null; };
  const night = whole("night", 100), from = whole("nightFrom", 23), to = whole("nightTo", 23), sunday = whole("sunday", 100), van = whole("van", 200);
  if (night === null || sunday === null || van === null) return "Les suppléments sont des pourcentages entiers.";
  if (from === null || to === null || from === to) return "Vérifie les heures de nuit.";
  const options: ZoneRow["options"] = {};
  for (const k of ORDER_OPTIONS) { const raw = get(`opt_${k}`).trim(); if (raw === "") continue; const c = toCents(raw); if (c === null || c > 20000) return "Le prix d’une option n’est pas lisible. Laisse vide pour ne pas la proposer."; options[k] = c; }
  return { zone, base_cents: money.base!, per_km_cents: money.km!, per_min_cents: min, minimum_cents: money.minimum!, night_pct: night, night_from: from, night_to: to, sunday_pct: sunday, van_pct: van, options };
}
export async function saveZone(adminId: string, z: ZoneRow): Promise<void> { await act(adminId, (sql) => [sql`SELECT app.admin_save_zone(${JSON.stringify(z)}::jsonb)`]); }
export async function deleteZone(adminId: string, zone: string): Promise<void> { await act(adminId, (sql) => [sql`SELECT app.admin_delete_zone(${zone})`]); }
export async function saveSettings(adminId: string, s: OrderSettings): Promise<void> { await act(adminId, (sql) => [sql`SELECT app.admin_order_settings(${s.open}::boolean, ${s.near_h}::int, ${s.far_h}::int, ${s.radius_km}::int)`]); }
