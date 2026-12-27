import { NextResponse, type NextRequest } from "next/server";
import { allowRouteEstimate, clientKey } from "@/lib/rate-limit";
import { computeRoute, inFrance, type Route } from "@/lib/route";

export type { Route };

/** Distance et durée d'un trajet en voiture (voir lib/route.ts). */
const num = (v: string | null) => (v === null ? NaN : Number(v));

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const from = { lon: num(p.get("fromLon")), lat: num(p.get("fromLat")) };
  const to = { lon: num(p.get("toLon")), lat: num(p.get("toLat")) };
  if (![from.lon, from.lat, to.lon, to.lat].every(Number.isFinite) || !inFrance(from) || !inFrance(to)) {
    return NextResponse.json({ erreur: "Adresses invalides ou hors de France" }, { status: 400 });
  }
  if (!allowRouteEstimate(clientKey(req.headers))) {
    return NextResponse.json({ erreur: "Trop de calculs en peu de temps. Réessayez dans quelques minutes." }, { status: 429 });
  }
  return NextResponse.json(await computeRoute(from, to));
}
