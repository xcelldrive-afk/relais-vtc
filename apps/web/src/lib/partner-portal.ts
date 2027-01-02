/**
 * Espace partenaire par lien secret (/partenaire/<jeton>) : le partenaire voit son lien de réservation,
 * ses courses du mois (date, référence, état, montant, commission) et télécharge son relevé.
 * Jamais le nom ni le téléphone des clients. Le chauffeur ouvre, renouvelle ou ferme l'accès.
 */
import { parseMonth } from "@/lib/documents/list";
import { sqlOwner, withUser } from "@/lib/db";

const TOKEN = /^[A-Za-z0-9_-]{24}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PortalRide = {
  pickupAt: Date; reference: string; status: string; totalCents: number; commissionBp: number; commissionCents: number; completed: boolean;
};

export type Portal = {
  month: string;
  partner: { name: string; code: string; commissionBp: number };
  driver: { company: string; slug: string; verified: boolean; address: string | null; siret: string | null };
  rides: PortalRide[];
  totals: { rides: number; revenueCents: number; commissionCents: number; upcoming: number };
};

export function portalUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}/partenaire/${token}`;
}

type Head = {
  partner_name: string; partner_code: string; commission_bp: number; driver_company: string; driver_slug: string;
  driver_verified: boolean; billing_address: string | null; siret: string | null;
};
type Row = { pickup_at: string | Date; reference: string; status: string; total_cents: string | number | null; commission_bp: number | null };

/** Chauffeur et code du partenaire derrière un lien secret ; null si le lien est fermé ou la page du chauffeur aussi. */
export async function getPortalPartner(token: string): Promise<{ partner: string; code: string; company: string; slug: string } | null> {
  if (!TOKEN.test(token)) return null;
  const [h] = (await sqlOwner()`SELECT * FROM app.public_partner_portal(${token})`) as Head[];
  return h?.driver_verified ? { partner: h.partner_name, code: h.partner_code, company: h.driver_company, slug: h.driver_slug } : null;
}

export async function getPortal(token: string, mois: string | undefined, now: Date = new Date()): Promise<Portal | null> {
  if (!TOKEN.test(token)) return null;
  const sql = sqlOwner();
  const h = ((await sql`SELECT * FROM app.public_partner_portal(${token})`) as Head[])[0];
  if (!h) return null;
  const month = parseMonth(mois, now);
  const rows = (await sql`SELECT * FROM app.public_partner_portal_rides(${token}, ${`${month}-01`}::date)`) as Row[];
  const rides: PortalRide[] = rows.map((r) => {
    const total = Number(r.total_cents ?? 0);
    const bp = Number(r.commission_bp ?? 0);
    return {
      pickupAt: new Date(r.pickup_at), reference: r.reference, status: r.status, totalCents: total, commissionBp: bp,
      commissionCents: Math.round((total * bp) / 10000), completed: r.status === "completed",
    };
  });
  const done = rides.filter((r) => r.completed);
  return {
    month,
    partner: { name: h.partner_name, code: h.partner_code, commissionBp: Number(h.commission_bp) },
    driver: { company: h.driver_company, slug: h.driver_slug, verified: h.driver_verified, address: h.billing_address, siret: h.siret },
    rides,
    totals: {
      rides: done.length,
      revenueCents: done.reduce((s, r) => s + r.totalCents, 0),
      commissionCents: done.reduce((s, r) => s + r.commissionCents, 0),
      upcoming: rides.filter((r) => ["draft", "quoted", "confirmed", "accepted", "en_route", "arrived", "on_board"].includes(r.status)).length,
    },
  };
}

/** Ouvre l'espace (nouveau lien, l'ancien cesse de marcher) ou le ferme. Renvoie le jeton, ou null si fermé ou introuvable. */
export async function setPortal(driverId: string, partnerId: string, open: boolean): Promise<string | null> {
  if (!UUID.test(partnerId)) return null;
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT app.partner_portal_set(${partnerId}, ${open}) AS token`]);
    return (rows as { token: string | null }[])[0]?.token ?? null;
  } catch (e) {
    if ((e as { code?: string }).code === "P0002") return null;
    throw e;
  }
}
