import "server-only";
/** Du devis accepté par une société à la vraie course. Les droits et le prix sont décidés par la base (migration 0096). */
import { normalizePhone } from "@relais/shared";
import { z } from "zod";
import { withUser } from "@/lib/db";
import { computeRoute, inFrance } from "@/lib/route";

export class BusinessBookingError extends Error {
  constructor(public readonly reason: "traveller" | "phone" | "address" | "past" | "not_accepted" | "not_driver" | "started" | "not_found" | "form") {
    super(`Course entreprise : ${reason}`);
    this.name = "BusinessBookingError";
  }
}

const reasonOf = (e: unknown): BusinessBookingError["reason"] | null => {
  const { code, detail } = (e ?? {}) as { code?: string; detail?: string };
  if (code === "P0002") return "not_found";
  if (code === "42501") return "not_driver";
  if (code === "22023") return detail === "traveller" ? "traveller" : "past";
  return null;
};

export async function setTraveller(userId: string, org: string, id: string, rawName: string, rawPhone: string): Promise<void> {
  const name = rawName.trim();
  if (name.length < 2 || name.length > 120) throw new BusinessBookingError("traveller");
  const phone = rawPhone.trim() ? normalizePhone(rawPhone) : null;
  if (rawPhone.trim() && !phone) throw new BusinessBookingError("phone");
  try {
    await withUser(userId, (sql) => [sql`SELECT app.business_set_traveller(${org}::uuid, ${id}::uuid, ${name}, ${phone})`]);
  } catch (e) {
    if ((e as { code?: string })?.code === "55000") throw new BusinessBookingError("started");
    const reason = reasonOf(e);
    if (reason) throw new BusinessBookingError(reason === "past" ? "form" : reason);
    throw e;
  }
}

const place = z.object({ label: z.string().trim().min(2).max(300), lon: z.number(), lat: z.number() });
const input = z.object({
  pickup: place, dropoff: place, luggage: z.number().int().min(0).max(12),
  vehicleCategory: z.enum(["berline", "van", "premium", "electrique"]), notes: z.string().trim().max(500).optional(),
});

export async function bookBusinessRide(adminId: string, org: string, id: string, raw: unknown): Promise<string> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) throw new BusinessBookingError(["pickup", "dropoff"].includes(String(parsed.error.issues[0]?.path[0])) ? "address" : "form");
  const v = parsed.data;
  if (!inFrance(v.pickup) || !inFrance(v.dropoff)) throw new BusinessBookingError("address");
  const route = await computeRoute(v.pickup, v.dropoff);
  const payload = {
    pickupLabel: v.pickup.label, pickupLon: v.pickup.lon, pickupLat: v.pickup.lat, dropoffLabel: v.dropoff.label, dropoffLon: v.dropoff.lon, dropoffLat: v.dropoff.lat,
    distanceM: Math.round(route.distanceM), durationS: Math.round(route.durationS), luggage: v.luggage, vehicleCategory: v.vehicleCategory, notes: v.notes ?? "",
  };
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT booking_id FROM app.admin_book_business_ride(${org}::uuid, ${id}::uuid, ${JSON.stringify(payload)}::jsonb)`]);
    return (rows as { booking_id: string }[])[0]!.booking_id;
  } catch (e) {
    if ((e as { code?: string })?.code === "55000") throw new BusinessBookingError("not_accepted");
    const reason = reasonOf(e);
    if (reason) throw new BusinessBookingError(reason);
    throw e;
  }
}
