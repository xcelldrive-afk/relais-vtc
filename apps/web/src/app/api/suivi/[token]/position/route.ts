/** Position et trajet restant pour le porteur du lien de suivi (interrogé toutes les 10 s, page visible). */
import { NextResponse } from "next/server";
import { getLiveTrip } from "@/lib/live-ride";
import { clientKey, createLimiter } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
const headers = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" };
const allow = createLimiter({ max: 120, windowMs: 600_000 });

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!allow(`${clientKey(req.headers)}:${token}`)) return NextResponse.json({ erreur: "Trop de demandes" }, { status: 429, headers });
  try {
    const trip = await getLiveTrip(token);
    return trip ? NextResponse.json(trip, { headers }) : NextResponse.json({ erreur: "Suivi introuvable" }, { status: 404, headers });
  } catch {
    return NextResponse.json({ erreur: "Suivi momentanément indisponible" }, { status: 503, headers });
  }
}
