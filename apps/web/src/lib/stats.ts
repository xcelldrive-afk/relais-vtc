/**
 * « Mes chiffres » : les 12 derniers mois du chauffeur (heure de Paris).
 * Courses terminées qu'il a roulées, montant facturé (ses factures), commissions gagnées en partageant,
 * commissions dues à ses partenaires apporteurs. Mode test : aucun encaissement réel.
 */
import { computeSplit, PLATFORM_FEE_BP, toParisLocal } from "@relais/shared";
import { shiftMonth } from "@/lib/documents/list";
import { withUser } from "@/lib/db";
import { netForColleague } from "@/lib/sharing/shares";

export type MonthStats = {
  month: string;
  ridesDriven: number;
  invoicedCents: number;
  sharedOut: number;
  shareCommissionCents: number;
  partnerCommissionCents: number;
};

export type StatRide = { month: string; ownerId: string; assignedId: string | null; totalCents: number; shareBp: number | null; partnerBp: number | null };

export function lastMonths(now: Date = new Date(), count = 12): string[] {
  const current = toParisLocal(now).slice(0, 7);
  return Array.from({ length: count }, (_, i) => shiftMonth(current, i - count + 1));
}

function sharerCents(totalCents: number, bp: number): number {
  try {
    return computeSplit({ totalCents, platformFeeBp: PLATFORM_FEE_BP.share, sharerCommissionBp: bp }).sharerCents;
  } catch {
    return 0;
  }
}

export function buildMonthlyStats(me: string, months: string[], rides: StatRide[], invoices: { month: string; cents: number }[]): MonthStats[] {
  const by = new Map<string, MonthStats>(months.map((m) => [m, {
    month: m, ridesDriven: 0, invoicedCents: 0, sharedOut: 0, shareCommissionCents: 0, partnerCommissionCents: 0,
  }]));
  for (const r of rides) {
    const s = by.get(r.month);
    if (!s) continue;
    if ((r.assignedId ?? r.ownerId) === me) s.ridesDriven += 1;
    if (r.ownerId === me) {
      if (r.assignedId && r.assignedId !== me) {
        s.sharedOut += 1;
        if (r.shareBp) s.shareCommissionCents += sharerCents(r.totalCents, r.shareBp);
      }
      if (r.partnerBp) s.partnerCommissionCents += Math.round((r.totalCents * r.partnerBp) / 10_000);
    }
  }
  for (const i of invoices) {
    const s = by.get(i.month);
    if (s) s.invoicedCents += i.cents;
  }
  return [...by.values()];
}

export async function getMonthlyStats(driverId: string, now: Date = new Date()): Promise<MonthStats[]> {
  const months = lastMonths(now);
  const from = `${months[0]}-01`;
  const [rides, invoices] = await withUser(driverId, (sql) => [
    sql`SELECT to_char(b.pickup_at AT TIME ZONE 'Europe/Paris', 'YYYY-MM') AS month, b.owner_driver_id, b.assigned_driver_id,
               pv.total_cents + coalesce(b.waiting_billed_cents, 0) AS total_cents, b.partner_commission_bp AS partner_bp,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_bp
        FROM app.bookings b LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        WHERE (b.owner_driver_id = ${driverId} OR b.assigned_driver_id = ${driverId}) AND b.status = 'completed'
          AND b.pickup_at >= (${from}::date::timestamp AT TIME ZONE 'Europe/Paris')`,
    sql`SELECT to_char(d.issued_at AT TIME ZONE 'Europe/Paris', 'YYYY-MM') AS month, sum(d.amount_cents) AS cents
        FROM app.documents d
        WHERE d.issuer_driver_id = ${driverId} AND d.kind = 'facture'
          AND d.issued_at >= (${from}::date::timestamp AT TIME ZONE 'Europe/Paris')
        GROUP BY 1`,
  ]);
  type R = { month: string; owner_driver_id: string; assigned_driver_id: string | null; total_cents: string | number | null; share_bp: number | null; partner_bp: number | null };
  return buildMonthlyStats(
    driverId,
    months,
    (rides as R[]).map((r) => ({
      month: r.month, ownerId: r.owner_driver_id, assignedId: r.assigned_driver_id, totalCents: Number(r.total_cents ?? 0),
      shareBp: r.share_bp === null ? null : Number(r.share_bp), partnerBp: r.partner_bp === null ? null : Number(r.partner_bp),
    })),
    (invoices as { month: string; cents: string | number }[]).map((i) => ({ month: i.month, cents: Number(i.cents) })),
  );
}

export type Origin = { key: "own" | "page" | "qr" | "partner" | "platform" | "assistance" | "colleague"; label: string; rides: number; cents: number | null };
const ORIGIN_LABELS: [Origin["key"], string][] = [
  ["own", "Mes clients"],
  ["page", "Ma page de réservation"],
  ["qr", "QR code (cartes de visite)"],
  ["partner", "Partenaires apporteurs"],
  ["platform", "Plateformes"],
  ["assistance", "Sociétés d'assistance"],
  ["colleague", "Courses de collègues"],
];

type OriginRide = {
  ownerId: string; assignedId?: string | null; source: string; channel?: string | null; fromPartner: boolean;
  totalCents: number | null; shareBp?: number | null;
};

function validInt(value:unknown):number|null{
  if((typeof value!=="number"&&typeof value!=="string")||(typeof value==="string"&&!/^\d+$/.test(value)))return null;
  const n=Number(value);return Number.isSafeInteger(n)&&n>=0?n:null;
}

function originAmount(me:string,r:OriginRide):number|null{
  const price=validInt(r.totalCents);
  if(price===null||price===0)return null;
  if(r.ownerId===me)return price;
  // Le prix client d'un collègue n'est pas une rémunération du chauffeur qui roule.
  const bp=validInt(r.shareBp);
  if(bp===null||bp>10_000)return null;
  try{return validInt(netForColleague(price,bp));}catch{return null;}
}

/** Courses terminées roulées par le chauffeur, montant de base propre ou NET estimé d'une course confiée.
 * Un montant indisponible rend le sous-total incomplet ; ne jamais retomber sur le prix brut d'un collègue. */
export function buildOrigins(me: string, rows: OriginRide[]): Origin[] {
  const acc = new Map<Origin["key"], { rides: number; cents: number | null }>();
  for (const r of rows) {
    if((r.assignedId??r.ownerId)!==me)continue;
    const key: Origin["key"] =
      r.ownerId !== me
        ? "colleague"
        : r.fromPartner
          ? "partner"
          : r.source === "platform"
            ? "platform"
            : r.source === "assistance"
              ? "assistance"
              : r.channel === "qr"
                ? "qr"
                : r.channel === "page" || r.source === "public"
                  ? "page"
                  : "own";
    const a = acc.get(key) ?? { rides: 0, cents: 0 };
    const cents=originAmount(me,r);
    a.rides += 1;
    a.cents = a.cents===null||cents===null?null:validInt(a.cents+cents);
    acc.set(key, a);
  }
  return ORIGIN_LABELS.filter(([k]) => acc.has(k)).map(([key, label]) => ({ key, label, ...acc.get(key)! }));
}

export async function getOrigins(driverId: string, now: Date = new Date()): Promise<Origin[]> {
  const months=lastMonths(now),from=months[0]+"-01",until=shiftMonth(months.at(-1)!,1)+"-01";
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT b.owner_driver_id, b.assigned_driver_id, b.source, b.channel, b.partner_id IS NOT NULL AS from_partner, pv.total_cents,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_bp
        FROM app.bookings b LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id AND pv.booking_id=b.id
        WHERE COALESCE(b.assigned_driver_id,b.owner_driver_id) = ${driverId} AND b.status = 'completed'
          AND b.pickup_at >= (${from}::date::timestamp AT TIME ZONE 'Europe/Paris')
          AND b.pickup_at < (${until}::date::timestamp AT TIME ZONE 'Europe/Paris')`,
  ]);
  if(!Array.isArray(rows))throw Error("Origines indisponibles");
  type R = { owner_driver_id: string; assigned_driver_id: string|null; source: string; channel: string | null; from_partner: boolean; total_cents: string | number | null; share_bp: string|number|null };
  return buildOrigins(
    driverId,
    (rows as R[]).map((r) => ({ ownerId: r.owner_driver_id, assignedId:r.assigned_driver_id, source: r.source, channel: r.channel, fromPartner: r.from_partner, totalCents:validInt(r.total_cents), shareBp:validInt(r.share_bp) })),
  );
}
