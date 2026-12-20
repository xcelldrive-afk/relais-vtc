import { NextResponse, type NextRequest } from "next/server";

/**
 * Recherche d'adresses et de lieux en France via le service public de géocodage (IGN Géoplateforme, ex-BAN).
 * Gratuit et sans clé. Le texte saisi n'est ni stocké ni envoyé à Sentry.
 */
export type Place = { label: string; lon: number; lat: number; kind: "address" | "poi" };

type Feature = {
  geometry?: { coordinates?: [number, number] };
  properties?: Record<string, unknown>;
};

function labelOf(p: Record<string, unknown>): string | null {
  if (typeof p.label === "string") return p.label;
  const name = Array.isArray(p.toponym) ? p.toponym[0] : (p.toponym ?? p.name);
  const city = Array.isArray(p.city) ? p.city[0] : p.city;
  if (typeof name !== "string") return null;
  return typeof city === "string" && !name.includes(city) ? `${name}, ${city}` : name;
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 3 || q.length > 200) return NextResponse.json({ places: [] });

  const url = new URL("https://data.geopf.fr/geocodage/search");
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "6");
  url.searchParams.set("index", "address,poi");

  try {
    const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(3500), cache: "no-store" });
    if (!res.ok) throw new Error(`Géocodage : HTTP ${res.status}`);
    const data = (await res.json()) as { features?: Feature[] };
    const seen = new Set<string>();
    const places: Place[] = [];
    for (const f of data.features ?? []) {
      const c = f.geometry?.coordinates;
      const p = f.properties ?? {};
      const label = labelOf(p);
      if (!c || !label || seen.has(label)) continue;
      seen.add(label);
      places.push({ label, lon: c[0], lat: c[1], kind: p._type === "poi" ? "poi" : "address" });
    }
    return NextResponse.json({ places: places.slice(0, 5) });
  } catch {
    console.error("[adresses] géocodage IGN indisponible");
    return NextResponse.json({ places: [], erreur: "Recherche d'adresses momentanément indisponible" }, { status: 502 });
  }
}
