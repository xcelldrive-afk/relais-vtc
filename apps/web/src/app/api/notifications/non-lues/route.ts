/** Nombre de notifications non lues du chauffeur connecté (interrogé par la cloche toutes les 20 s). */
import { NextResponse } from "next/server";
import { requireDriverId, NotSignedInError, NoDriverProfileError } from "@/lib/auth";
import { hasFullApp } from "@/lib/pilot-config";
import { scheduleFollowups } from "@/lib/alerts";
import { unreadCount } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const unavailable = () => NextResponse.json({ error: "Lecture momentanément indisponible." }, { status: 503, headers: { "cache-control": "no-store" } });

export async function GET() {
  const pilot = hasFullApp(process.env);
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch (error) {
    if (pilot && !(error instanceof NotSignedInError || error instanceof NoDriverProfileError)) return unavailable();
    return NextResponse.json({ count: 0 }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  try {
    const count = await unreadCount(driverId);
    scheduleFollowups();
    return NextResponse.json({ count }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (pilot) return unavailable();
    throw error;
  }
}
