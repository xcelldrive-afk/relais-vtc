/** Gares, aéroports et destinations courantes : reconnus à leur nom, sans aucun service. Coordonnées publiques contrôlées (packages/shared/src/hubs.ts). */
import { crowKm, DESTINATIONS, hubPlace, TRANSPORT_HUBS, type Hub } from "@relais/shared";
import type { Place, Point } from "@/lib/address-search";

export const norm = (t: string) => t.replace(/œ/gi, "oe").replace(/æ/gi, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const SMALL = new Set(["de", "du", "des", "d", "la", "le", "les", "l", "a", "au", "aux", "en", "sur", "sous", "et"]);
export const words = (t: string) => norm(t).split(" ").filter((w) => w && !SMALL.has(w));
const NEAR_KM = 120;

/** « la gare », « l'aéroport » sans ville : il faut un autre lieu pour savoir lequel. */
export const vagueKind = (q: string): Hub["kind"] | null => { const w = words(q).filter((x) => x !== "sncf").join(" "); return w === "gare" ? "gare" : w === "aeroport" ? "aeroport" : null; };

export function knownPlaces(q: string, near: Point | null = null): Place[] {
  const vague = vagueKind(q);
  if (vague) {
    if (!near) return [];
    const by = TRANSPORT_HUBS.filter((h) => h.kind === vague).map((h) => ({ h, km: crowKm(h, near) })).filter((x) => x.km <= NEAR_KM).sort((a, b) => a.km - b.km);
    // Les autres seulement s'ils sont à peu près aussi près.
    return by.filter((x) => x.km <= Math.max(15, by[0]!.km * 2)).slice(0, 3).map((x) => hubPlace(x.h));
  }
  const said = words(/\b(?:roissy|cdg)\b/.test(norm(q)) ? "aeroport paris charles de gaulle" : /^(?:orly|nantes atlantique)$/.test(norm(q)) ? `aeroport ${q}` : q).filter((w) => w !== "sncf");
  if (said[0] === "gare" || said[0] === "aeroport") {
    const hubs = TRANSPORT_HUBS.filter((h) => { const name = new Set(words(`${h.name} ${h.cityName}`)); return h.kind === said[0] && said.every((w) => name.has(w)); });
    return hubs.length <= 3 ? hubs.map(hubPlace) : [];
  }
  const same = said.join(" ");
  return DESTINATIONS.filter((d) => words(d.name).join(" ") === same || (d.slug === "la-baule" && same === "baule escoublac")).slice(0, 1).map((d) => ({ label: d.label, lat: d.lat, lon: d.lon, kind: "poi" as const }));
}
