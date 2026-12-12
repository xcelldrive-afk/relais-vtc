import { NextResponse, type NextRequest } from "next/server";

/**
 * Distance et durée d'un trajet en voiture.
 * - Avec GOOGLE_MAPS_API_KEY : Google Routes (trafic compris).
 * - Sans clé : estimation (distance à vol d'oiseau × 1,3, 45 km/h de moyenne), signalée comme telle à l'écran.
 */
export type Route = { distanceM: number; durationS: number; source: "google" | "estimation" };

const num = (v: string | null) => (v === null ? NaN : Number(v));
const inFrance = (lon: number, lat: number) => lon > -6 && lon < 10 && lat > 41 && lat < 52;

function haversineM(aLon: number, aLat: number, bLon: number, bLat: number) {
  const r = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

async function googleRoute(o: [number, number], d: [number, number], key: string): Promise<Route> {
  const res = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "routes.duration,routes.distanceMeters",
    },
    body: JSON.stringify({
      origin: { location: { latLng: { longitude: o[0], latitude: o[1] } } },
      destination: { location: { latLng: { longitude: d[0], latitude: d[1] } } },
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
    }),
  });
  if (!res.ok) throw new Error(`Google Routes : HTTP ${res.status}`);
  const data = (await res.json()) as { routes?: { distanceMeters?: number; duration?: string }[] };
  const r = data.routes?.[0];
  if (!r?.distanceMeters || !r.duration) throw new Error("Google Routes : aucun itinéraire");
  return { distanceM: r.distanceMeters, durationS: parseInt(r.duration, 10), source: "google" };
}

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const o: [number, number] = [num(p.get("fromLon")), num(p.get("fromLat"))];
  const d: [number, number] = [num(p.get("toLon")), num(p.get("toLat"))];
  if (![...o, ...d].every(Number.isFinite) || !inFrance(...o) || !inFrance(...d)) {
    return NextResponse.json({ erreur: "Adresses invalides ou hors de France" }, { status: 400 });
  }

  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (key) {
    try {
      return NextResponse.json(await googleRoute(o, d, key));
    } catch (error) {
      console.error("Calcul d'itinéraire Google indisponible, estimation utilisée", error);
    }
  }
  const distanceM = Math.round(haversineM(o[0], o[1], d[0], d[1]) * 1.3);
  const durationS = Math.round((distanceM / 1000 / 45) * 3600 + 180);
  return NextResponse.json({ distanceM, durationS, source: "estimation" } satisfies Route);
}
