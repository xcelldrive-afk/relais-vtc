/** Position envoyée par l'appli mobile, même quand un GPS est à l'écran. 401 et 409 demandent à l'appli de s'arrêter. */
import { NextResponse } from "next/server";
import { setRidePosition, stopAuthorizedRidePosition } from "@/lib/live-ride";
import { readPositionToken } from "@/lib/position-token";

export const dynamic = "force-dynamic";
const reply = (ok: boolean, status = 200) => NextResponse.json({ ok }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  const claim = readPositionToken(req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "");
  if (!claim) return reply(false, 401);
  const body = (await req.json().catch(() => null)) as { lat?: unknown; lon?: unknown } | null;
  if (typeof body?.lat !== "number" || typeof body.lon !== "number") return reply(false, 400);
  try {
    return (await setRidePosition(claim.driverId, claim.bookingId, claim.sessionId, { lat: body.lat, lon: body.lon })) ? reply(true) : reply(false, 409);
  } catch { return reply(false, 503); }
}

export async function DELETE(req: Request) {
  const claim=readPositionToken(req.headers.get("authorization")?.replace(/^Bearer /, "")??"");
  if (!claim) return reply(false,401);
  try { return (await stopAuthorizedRidePosition(claim.driverId,claim.bookingId,claim.sessionId)) ? reply(true) : reply(false,409); }
  catch { return reply(false,503); }
}
