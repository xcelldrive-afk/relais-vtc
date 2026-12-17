/**
 * Aéroports et gares pour les pages « VTC <lieu> » de l'annuaire et le formulaire de réservation (?vers= / ?depuis=).
 * Coordonnées publiques de l'entrée principale (à quelques centaines de mètres près) ; aucune distance ni prix ici.
 * Une page n'est publiée que si la ville rattachée a au moins un chauffeur dans l'annuaire.
 */
export type HubKind = "aeroport" | "gare";

export type Hub = { slug: string; name: string; kind: HubKind; citySlug: string; cityName: string; lat: number; lon: number };

export const TRANSPORT_HUBS: readonly Hub[] = [
  { slug: "aeroport-nantes-atlantique", name: "Aéroport Nantes Atlantique", kind: "aeroport", citySlug: "nantes", cityName: "Nantes", lat: 47.1532, lon: -1.6078 },
  { slug: "gare-de-nantes", name: "Gare de Nantes", kind: "gare", citySlug: "nantes", cityName: "Nantes", lat: 47.2173, lon: -1.5418 },
  { slug: "aeroport-paris-charles-de-gaulle", name: "Aéroport Paris-Charles-de-Gaulle", kind: "aeroport", citySlug: "paris", cityName: "Paris", lat: 49.0097, lon: 2.5479 },
  { slug: "aeroport-paris-orly", name: "Aéroport Paris-Orly", kind: "aeroport", citySlug: "paris", cityName: "Paris", lat: 48.7262, lon: 2.3652 },
  { slug: "gare-de-lyon-paris", name: "Gare de Lyon (Paris)", kind: "gare", citySlug: "paris", cityName: "Paris", lat: 48.8443, lon: 2.3744 },
  { slug: "gare-montparnasse", name: "Gare Montparnasse (Paris)", kind: "gare", citySlug: "paris", cityName: "Paris", lat: 48.8412, lon: 2.32 },
  { slug: "aeroport-lyon-saint-exupery", name: "Aéroport Lyon-Saint-Exupéry", kind: "aeroport", citySlug: "lyon", cityName: "Lyon", lat: 45.7256, lon: 5.0811 },
  { slug: "gare-lyon-part-dieu", name: "Gare de Lyon-Part-Dieu", kind: "gare", citySlug: "lyon", cityName: "Lyon", lat: 45.7606, lon: 4.8594 },
  { slug: "aeroport-bordeaux-merignac", name: "Aéroport de Bordeaux-Mérignac", kind: "aeroport", citySlug: "bordeaux", cityName: "Bordeaux", lat: 44.8283, lon: -0.7156 },
  { slug: "gare-bordeaux-saint-jean", name: "Gare de Bordeaux-Saint-Jean", kind: "gare", citySlug: "bordeaux", cityName: "Bordeaux", lat: 44.8258, lon: -0.5562 },
  { slug: "aeroport-toulouse-blagnac", name: "Aéroport Toulouse-Blagnac", kind: "aeroport", citySlug: "toulouse", cityName: "Toulouse", lat: 43.6293, lon: 1.3638 },
  { slug: "aeroport-marseille-provence", name: "Aéroport Marseille-Provence", kind: "aeroport", citySlug: "marseille", cityName: "Marseille", lat: 43.4393, lon: 5.2214 },
  { slug: "gare-marseille-saint-charles", name: "Gare de Marseille-Saint-Charles", kind: "gare", citySlug: "marseille", cityName: "Marseille", lat: 43.3027, lon: 5.3806 },
  { slug: "aeroport-nice-cote-d-azur", name: "Aéroport Nice-Côte d'Azur", kind: "aeroport", citySlug: "nice", cityName: "Nice", lat: 43.6584, lon: 7.2159 },
];

const BY_SLUG = new Map(TRANSPORT_HUBS.map((h) => [h.slug, h]));

export function hubBySlug(slug: string | undefined | null): Hub | null {
  if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  return BY_SLUG.get(slug) ?? null;
}

export const hubsOfCity = (citySlug: string): Hub[] => TRANSPORT_HUBS.filter((h) => h.citySlug === citySlug);

/** Lieu prêt pour le champ d'adresse du formulaire. */
export const hubPlace = (h: Hub) => ({ label: h.name, lat: h.lat, lon: h.lon, kind: "poi" as const });
