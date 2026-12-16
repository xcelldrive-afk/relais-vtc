/** Nombre de notifications non lues du chauffeur connecté (interrogé par la cloche toutes les 20 s). */
import { NextResponse } from "next/server";
import { requireDriverId } from "@/lib/auth";
import { unreadCount } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return NextResponse.json({ count: 0 }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const count = await unreadCount(driverId);
  return NextResponse.json({ count }, { headers: { "cache-control": "no-store" } });
}
