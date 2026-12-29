/**
 * Partage d'une course entre chauffeurs (app.shares et fonctions de la migration 0003).
 * Le collègue ne voit, avant d'accepter, ni le client, ni le passager, ni le prix payé par le client.
 */
import { randomUUID } from "node:crypto";
import { computeSplit, PLATFORM_FEE_BP, SHARE_COMMISSION_BP, type OptionKind } from "@relais/shared";
import { hasFullApp } from "@/lib/pilot-config";
import { withUser } from "@/lib/db";

export type Colleague = { id: string; displayName: string; companyName: string; city: string | null };
export type ShareState = {
  shareId: string;
  status: "offered" | "accepted";
  toCompany: string | null;
  acceptedByCompany: string | null;
  fromCompany: string;
  commissionBp: number;
  expiresAt: Date;
  netCents: number;
} | null;
export type Offer = {
  shareId: string;
  bookingId: string;
  pickupAt: Date;
  pickupAddress: string;
  dropoffAddress: string;
  passengers: number;
  luggage: number;
  vehicleCategory: string;
  options: Partial<Record<OptionKind, number>>;
  netCents: number;
  expiresAt: Date;
  fromCompany: string;
  targeted: boolean;
};

type Reason = "not_verified" | "not_shareable" | "too_late" | "commission" | "expired" | "taken" | "option" | "seats" | "colleague_seats" | "colleague_option" | "same_group" | "not_found";
export class ShareError extends Error {
  constructor(public readonly reason: Reason) {
    super(`Partage impossible : ${reason}`);
    this.name = "ShareError";
  }
}

const HOUR = 3600_000;

export function netForColleague(totalCents: number, commissionBp: number): number {
  return computeSplit({ totalCents, platformFeeBp: PLATFORM_FEE_BP.share, sharerCommissionBp: commissionBp }).driverCents;
}

/** La plus proche entre 24 h après l'envoi et 1 h avant la prise en charge ; null à moins d'1 h du départ. */
export function offerExpiry(pickupAt: Date, now: Date): Date | null {
  const latest = pickupAt.getTime() - HOUR;
  if (latest <= now.getTime()) return null;
  return new Date(Math.min(now.getTime() + 24 * HOUR, latest));
}

export async function findColleagues(driverId: string, q: string): Promise<Colleague[]> {
  const term = q.trim();
  if (term.length < 2 || term.length > 80) return [];
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT id, display_name, company_name, city FROM app.find_colleagues(${term})`]);
  return (rows as { id: string; display_name: string; company_name: string; city: string | null }[]).map((r) => ({
    id: r.id,
    displayName: r.display_name,
    companyName: r.company_name,
    city: r.city,
  }));
}

/** Collègues vérifiés avec qui le chauffeur a déjà fait affaire (6 au plus, les plus récents d'abord). */
export async function recentColleagues(driverId: string): Promise<(Colleague & { rides: number })[]> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT id, display_name, company_name, city, rides FROM app.recent_colleagues()`]);
  return (rows as { id: string; display_name: string; company_name: string; city: string | null; rides: string | number }[]).map((r) => ({
    id: r.id, displayName: r.display_name, companyName: r.company_name, city: r.city, rides: Number(r.rides),
  }));
}

export async function getShareState(driverId: string, bookingId: string): Promise<ShareState> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.booking_share_state(${bookingId})`]);
  const r = (rows as {
    share_id: string; status: "offered" | "accepted"; to_company: string | null; accepted_by_company: string | null;
    from_company: string; commission_bp: number; expires_at: string | Date; total_cents: string | number;
  }[])[0];
  if (!r) return null;
  return {
    shareId: r.share_id,
    status: r.status,
    toCompany: r.to_company,
    acceptedByCompany: r.accepted_by_company,
    fromCompany: r.from_company,
    commissionBp: Number(r.commission_bp),
    expiresAt: new Date(r.expires_at),
    netCents: netForColleague(Number(r.total_cents), Number(r.commission_bp)),
  };
}

export async function shareBooking(
  driverId: string,
  input: { bookingId: string; toDriverId: string | null; commissionBp: number },
  now: Date = new Date(),
): Promise<{ shareId: string }> {
  const { bookingId, toDriverId, commissionBp } = input;
  if (!Number.isInteger(commissionBp) || (!(commissionBp === 0 && hasFullApp(process.env)) && (commissionBp < SHARE_COMMISSION_BP.min || commissionBp > SHARE_COMMISSION_BP.max))) {
    throw new ShareError("commission");
  }
  if (toDriverId === driverId) throw new ShareError("not_shareable");

  const [me, rows] = await withUser(driverId, (sql) => [
    sql`SELECT status FROM app.drivers WHERE id = ${driverId}`,
    sql`SELECT b.status, b.source, b.pickup_at, b.owner_driver_id,
               (SELECT count(*) FROM app.shares s WHERE s.booking_id = b.id AND s.status IN ('offered', 'accepted')) AS live
        FROM app.bookings b WHERE b.id = ${bookingId}`,
  ]);
  if ((me as { status: string }[])[0]?.status !== "verified") throw new ShareError("not_verified");
  const b = (rows as { status: string; source: string; pickup_at: string | Date; owner_driver_id: string; live: string | number }[])[0];
  if (!b || b.owner_driver_id !== driverId || b.status !== "confirmed" || b.source === "share" || Number(b.live) > 0) {
    throw new ShareError("not_shareable");
  }
  const expiresAt = offerExpiry(new Date(b.pickup_at), now);
  if (!expiresAt) throw new ShareError("too_late");

  const shareId = randomUUID();
  try {
    await withUser(driverId, (sql) => [
      sql`INSERT INTO app.shares (id, booking_id, from_driver_id, to_driver_id, commission_bp, expires_at)
          VALUES (${shareId}, ${bookingId}, ${driverId}, ${toDriverId}, ${commissionBp}, ${expiresAt.toISOString()})`,
    ]);
  } catch (e) {
    const err = e as { code?: string; message?: string };
    if (err.code === "P0001" && /collègue sans/i.test(err.message ?? "")) throw new ShareError(/places/i.test(err.message ?? "") ? "colleague_seats" : "colleague_option");
    if (err.code === "23505" || err.code === "P0001" || err.code === "P0002" || err.code === "23503") throw new ShareError("not_shareable");
    if (err.code === "42501") throw new ShareError("not_verified");
    throw e;
  }
  return { shareId };
}

export async function cancelShare(driverId: string, shareId: string): Promise<void> {
  const [rows] = await withUser(driverId, (sql) => [
    sql`UPDATE app.shares SET status = 'cancelled', responded_at = now()
        WHERE id = ${shareId} AND from_driver_id = ${driverId} AND status = 'offered'
        RETURNING id`,
  ]);
  if ((rows as unknown[]).length === 0) throw new ShareError("not_found");
}

export async function listMyOffers(driverId: string): Promise<Offer[]> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_offers()`]);
  return (rows as {
    share_id: string; booking_id: string; pickup_at: string | Date; pickup_address: string; dropoff_address: string;
    passengers: number; luggage: number; vehicle_category: string; options: Record<string, number> | null;
    total_cents: string | number; commission_bp: number; expires_at: string | Date; from_company: string; targeted: boolean;
  }[]).map((r) => ({
    shareId: r.share_id,
    bookingId: r.booking_id,
    pickupAt: new Date(r.pickup_at),
    pickupAddress: r.pickup_address,
    dropoffAddress: r.dropoff_address,
    passengers: Number(r.passengers),
    luggage: Number(r.luggage),
    vehicleCategory: r.vehicle_category,
    options: (r.options ?? {}) as Partial<Record<OptionKind, number>>,
    netCents: netForColleague(Number(r.total_cents), Number(r.commission_bp)),
    expiresAt: new Date(r.expires_at),
    fromCompany: r.from_company,
    targeted: Boolean(r.targeted),
  }));
}

const ACCEPT_ERRORS: [RegExp, Reason][] = [
  [/expir/i, "expired"],
  [/indisponible/i, "taken"],
  [/option/i, "option"],
  [/places/i, "seats"],
  [/même groupe/i, "same_group"],
  [/vérifiés/i, "not_verified"],
  [/destinée/i, "not_found"],
];

export async function acceptOffer(driverId: string, shareId: string): Promise<{ bookingId: string }> {
  let rows: unknown;
  try {
    [rows] = await withUser(driverId, (sql) => [sql`SELECT booking_id FROM app.accept_share(${shareId})`]);
  } catch (e) {
    const message = (e as Error).message ?? "";
    const hit = ACCEPT_ERRORS.find(([re]) => re.test(message));
    if (hit) throw new ShareError(hit[1]);
    throw e;
  }
  const r = (rows as { booking_id: string }[])[0];
  if (!r) throw new ShareError("not_found");
  return { bookingId: r.booking_id };
}
