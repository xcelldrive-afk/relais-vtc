/**
 * Partenaires apporteurs du chauffeur (hôtels, restaurants, agences…). Ils lui envoient des clients par un lien
 * vers sa page de réservation ; la commission (5 à 15 %) est figée sur chaque course par la base.
 * Le montant dû est indicatif : aucun versement dans l'appli pour l'instant.
 */
import { normalizePhone } from "@relais/shared";
import { withUser } from "@/lib/db";

import { PARTNER_KINDS, type PartnerKind } from "@/lib/partner-kinds";

export { PARTNER_KINDS, type PartnerKind };

export type PartnerField = "name" | "kind" | "phone" | "email" | "commission" | "notes";

export class PartnerInputError extends Error {
  constructor(public readonly field: PartnerField) {
    super(`Partenaire : ${field}`);
    this.name = "PartnerInputError";
  }
}

export class PartnerLinkError extends Error {
  constructor(public readonly reason: "closed" | "partner" | "not_found") {
    super(`Partenaire de la course : ${reason}`);
    this.name = "PartnerLinkError";
  }
}

export type PartnerInput = {
  name: string; kind: PartnerKind; contactName: string | null; phone: string | null; email: string | null; commissionBp: number; notes: string | null;
};
type RawInput = Partial<Record<"name" | "kind" | "contactName" | "phone" | "email" | "commission" | "notes", string>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const clean = (v: string | undefined) => (v ?? "").trim().replace(/\s+/g, " ");
const orNull = (v: string) => (v === "" ? null : v);

export function parsePartner(input: RawInput): PartnerInput {
  const name = clean(input.name);
  if (name.length < 2 || name.length > 120) throw new PartnerInputError("name");
  const kind = clean(input.kind) as PartnerKind;
  if (!(kind in PARTNER_KINDS)) throw new PartnerInputError("kind");
  const contactName = clean(input.contactName).slice(0, 120);
  const rawPhone = clean(input.phone);
  const phone = rawPhone === "" ? null : normalizePhone(rawPhone);
  if (rawPhone !== "" && !phone) throw new PartnerInputError("phone");
  const email = clean(input.email).toLowerCase();
  if (email !== "" && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new PartnerInputError("email");
  const c = clean(input.commission).replace(/\s?%$/, "");
  if (!/^\d{1,2}([.,]\d{1,2})?$/.test(c)) throw new PartnerInputError("commission");
  const commissionBp = Math.round(Number(c.replace(",", ".")) * 100);
  if (commissionBp < 500 || commissionBp > 1500) throw new PartnerInputError("commission");
  const notes = (input.notes ?? "").trim();
  if (notes.length > 1000) throw new PartnerInputError("notes");
  return { name, kind, contactName: orNull(contactName), phone, email: orNull(email), commissionBp, notes: orNull(notes) };
}

/** Code d'un lien partenaire (?p=…), ou null s'il n'a pas la bonne forme. */
export function normalizePartnerCode(v: string | undefined | null): string | null {
  const c = (v ?? "").trim().toLowerCase();
  return /^[a-z0-9]{8}$/.test(c) ? c : null;
}

export const partnerLink = (origin: string, slug: string, code: string) => `${origin.replace(/\/+$/, "")}/${slug}?p=${code}`;

export type PartnerSummary = {
  id: string; name: string; kind: PartnerKind; code: string; commissionBp: number; active: boolean;
  rides: number; revenueCents: number; commissionCents: number;
};

/** Partenaires du chauffeur et, pour le mois (Paris), leurs courses terminées, chiffre et commission due. */
export async function listPartners(driverId: string, month: string): Promise<PartnerSummary[]> {
  const start = `${MONTH.test(month) ? month : "2000-01"}-01`;
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT p.id, p.name, p.kind, p.code, p.commission_bp, p.active,
               count(b.id) AS rides, COALESCE(sum(pv.total_cents), 0) AS revenue,
               COALESCE(sum(round(pv.total_cents * b.partner_commission_bp / 10000.0)), 0) AS commission
        FROM app.partners p
        LEFT JOIN app.bookings b ON b.partner_id = p.id AND b.status = 'completed'
             AND b.pickup_at >= (${start}::date::timestamp AT TIME ZONE 'Europe/Paris')
             AND b.pickup_at <  ((${start}::date + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris')
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        WHERE p.owner_driver_id = ${driverId}
        GROUP BY p.id
        ORDER BY p.active DESC, p.name`,
  ]);
  type R = { id: string; name: string; kind: PartnerKind; code: string; commission_bp: number; active: boolean; rides: string | number; revenue: string | number; commission: string | number };
  return (rows as R[]).map((r) => ({
    id: r.id, name: r.name, kind: r.kind, code: r.code, commissionBp: Number(r.commission_bp), active: r.active,
    rides: Number(r.rides), revenueCents: Number(r.revenue), commissionCents: Number(r.commission),
  }));
}

export type PartnerRide = {
  id: string; reference: string; pickupAt: Date; status: string; clientName: string | null; totalCents: number;
  commissionBp: number; commissionCents: number; completed: boolean;
};

export type PartnerDetail = Omit<PartnerSummary, "rides" | "revenueCents" | "commissionCents"> & {
  contactName: string | null; phone: string | null; email: string | null; notes: string | null;
  /** Jeton de l'espace partenaire (/partenaire/<jeton>), null si l'accès est fermé. */
  portalToken: string | null;
  rides: PartnerRide[];
  totals: { rides: number; revenueCents: number; commissionCents: number };
};

export async function getPartner(driverId: string, partnerId: string, month: string): Promise<PartnerDetail | null> {
  if (!UUID.test(partnerId)) return null;
  const start = `${MONTH.test(month) ? month : "2000-01"}-01`;
  const [partners, rides] = await withUser(driverId, (sql) => [
    sql`SELECT id, name, kind, code, commission_bp, active, contact_name, phone, email, notes, portal_token
        FROM app.partners WHERE id = ${partnerId} AND owner_driver_id = ${driverId}`,
    sql`SELECT b.id, b.reference, b.pickup_at, b.status, pv.total_cents, b.partner_commission_bp, c.full_name AS client_name
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE b.partner_id = ${partnerId} AND b.owner_driver_id = ${driverId} AND b.status <> 'cancelled'
          AND b.pickup_at >= (${start}::date::timestamp AT TIME ZONE 'Europe/Paris')
          AND b.pickup_at <  ((${start}::date + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris')
        ORDER BY b.pickup_at`,
  ]);
  type P = { id: string; name: string; kind: PartnerKind; code: string; commission_bp: number; active: boolean; contact_name: string | null; phone: string | null; email: string | null; notes: string | null; portal_token?: string | null };
  const p = (partners as P[])[0];
  if (!p) return null;
  type R = { id: string; reference: string; pickup_at: string | Date; status: string; total_cents: string | number | null; partner_commission_bp: number | null; client_name: string | null };
  const list: PartnerRide[] = (rides as R[]).map((r) => {
    const total = Number(r.total_cents ?? 0);
    return {
      id: r.id, reference: r.reference, pickupAt: new Date(r.pickup_at), status: r.status, clientName: r.client_name, totalCents: total,
      commissionBp: Number(r.partner_commission_bp ?? 0),
      commissionCents: Math.round((total * Number(r.partner_commission_bp ?? 0)) / 10000), completed: r.status === "completed",
    };
  });
  const done = list.filter((r) => r.completed);
  return {
    id: p.id, name: p.name, kind: p.kind, code: p.code, commissionBp: Number(p.commission_bp), active: p.active,
    contactName: p.contact_name, phone: p.phone, email: p.email, notes: p.notes, portalToken: p.portal_token ?? null, rides: list,
    totals: { rides: done.length, revenueCents: done.reduce((s, r) => s + r.totalCents, 0), commissionCents: done.reduce((s, r) => s + r.commissionCents, 0) },
  };
}

export async function createPartner(driverId: string, input: RawInput): Promise<string> {
  const p = parsePartner(input);
  const [rows] = await withUser(driverId, (sql) => [
    sql`INSERT INTO app.partners (owner_driver_id, name, kind, contact_name, phone, email, commission_bp, notes)
        VALUES (${driverId}, ${p.name}, ${p.kind}, ${p.contactName}, ${p.phone}, ${p.email}, ${p.commissionBp}, ${p.notes})
        RETURNING id`,
  ]);
  return (rows as { id: string }[])[0]!.id;
}

/** Modifie un partenaire ; active = "false" le désactive (son lien ne rattache plus, l'historique reste). */
export async function updatePartner(driverId: string, partnerId: string, input: RawInput & { active?: string }): Promise<boolean> {
  const p = parsePartner(input);
  if (!UUID.test(partnerId)) return false;
  const active = input.active !== "false";
  const [rows] = await withUser(driverId, (sql) => [
    sql`UPDATE app.partners SET name = ${p.name}, kind = ${p.kind}, contact_name = ${p.contactName}, phone = ${p.phone}, email = ${p.email},
               commission_bp = ${p.commissionBp}, notes = ${p.notes}, active = ${active}
        WHERE id = ${partnerId} RETURNING id`,
  ]);
  return (rows as unknown[]).length > 0;
}

/** Rattache (ou retire) un partenaire à une course du détenteur ; la base fige la commission. */
export async function setBookingPartner(driverId: string, bookingId: string, partnerId: string | null): Promise<void> {
  if (!UUID.test(bookingId) || (partnerId !== null && !UUID.test(partnerId))) throw new PartnerLinkError("not_found");
  let rows: unknown[];
  try {
    [rows] = (await withUser(driverId, (sql) => [
      sql`UPDATE app.bookings SET partner_id = ${partnerId} WHERE id = ${bookingId} AND owner_driver_id = ${driverId} RETURNING id`,
    ])) as [unknown[]];
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0001") throw new PartnerLinkError("closed");
    if (code === "42501") throw new PartnerLinkError("partner");
    throw e;
  }
  if (rows.length === 0) throw new PartnerLinkError("not_found");
}

/** Partenaires actifs, pour rattacher une course. */
export async function listPartnerChoices(driverId: string): Promise<{ id: string; name: string; commissionBp: number }[]> {
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT id, name, commission_bp FROM app.partners WHERE owner_driver_id = ${driverId} AND active ORDER BY name`,
  ]);
  return (rows as { id: string; name: string; commission_bp: number }[]).map((r) => ({ id: r.id, name: r.name, commissionBp: Number(r.commission_bp) }));
}

/** Code du partenaire et lien public du chauffeur, pour le lien et le QR code. */
export async function getPartnerCode(driverId: string, partnerId: string): Promise<{ code: string; slug: string; name: string } | null> {
  if (!UUID.test(partnerId)) return null;
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT p.code, d.slug, p.name FROM app.partners p JOIN app.drivers d ON d.id = p.owner_driver_id
        WHERE p.id = ${partnerId} AND p.owner_driver_id = ${driverId}`,
  ]);
  return (rows as { code: string; slug: string; name: string }[])[0] ?? null;
}

/** QR code (SVG) du lien partenaire, à imprimer pour l'accueil ou les chambres. */
export async function partnerQrSvg(url: string): Promise<string> {
  const QRCode = await import("qrcode");
  return QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: "#12181D", light: "#FFFFFF" } });
}
