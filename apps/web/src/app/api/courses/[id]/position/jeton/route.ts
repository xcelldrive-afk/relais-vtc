/** Jeton de position pour l'appli mobile : demandé par la page de conduite du chauffeur connecté qui fait la course. */
import { NextResponse } from "next/server";
import { requireDriverId } from "@/lib/auth";
import { getBooking } from "@/lib/bookings/list";
import { beginRidePosition, LIVE_STATUSES } from "@/lib/live-ride";
import { createPositionToken } from "@/lib/position-token";

export const dynamic = "force-dynamic";
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return reply({ ok: false }, 415);
  let driverId: string;
  try { driverId = await requireDriverId(); } catch { return reply({ ok: false }, 401); }
  try {
    const b = await getBooking(driverId, (await params).id);
    if (!b?.assignedToMe || !LIVE_STATUSES.has(b.status)) return reply({ ok: false }, 409);
    const sessionId = await beginRidePosition(driverId, b.id);
    if (!sessionId) return reply({ ok: false }, 409);
    const token = createPositionToken(driverId, b.id, sessionId);
    return token ? reply({ token }) : reply({ ok: false }, 503);
  } catch { return reply({ ok: false }, 503); }
}
