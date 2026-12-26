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

/**
 * Destinations courantes au départ d'une ville : pour montrer de vrais prix sur la page de la ville, sans page par trajet
 * (« VTC Nantes Angers » n'a pas de volume de recherche mesurable, Ubersuggest, 26/12/2026).
 * Centre de la commune ou entrée du site, contrôlés avec GeoNames, Wikipédia et OpenChargeMap.
 */
export type Destination = { slug: string; name: string; label: string; citySlug: string; lat: number; lon: number };
export const DESTINATIONS: readonly Destination[] = [
  { slug: "clisson", name: "Clisson", label: "Clisson, centre", citySlug: "nantes", lat: 47.0871, lon: -1.283 },
  { slug: "pornic", name: "Pornic", label: "Pornic, centre", citySlug: "nantes", lat: 47.1158, lon: -2.1033 },
  { slug: "saint-nazaire", name: "Saint-Nazaire", label: "Saint-Nazaire, centre", citySlug: "nantes", lat: 47.2751, lon: -2.2179 },
  { slug: "la-baule", name: "La Baule", label: "La Baule, centre", citySlug: "nantes", lat: 47.2867, lon: -2.3908 },
  { slug: "la-roche-sur-yon", name: "La Roche-sur-Yon", label: "La Roche-sur-Yon, centre", citySlug: "nantes", lat: 46.6697, lon: -1.4276 },
  { slug: "puy-du-fou", name: "Puy du Fou", label: "Puy du Fou, Les Epesses", citySlug: "nantes", lat: 46.8934, lon: -0.9313 },
  { slug: "angers", name: "Angers", label: "Angers, centre", citySlug: "nantes", lat: 47.4716, lon: -0.552 },
  { slug: "rennes", name: "Rennes", label: "Rennes, centre", citySlug: "nantes", lat: 48.1111, lon: -1.6743 },
];
export const destinationsOf = (citySlug: string): Destination[] => DESTINATIONS.filter((d) => d.citySlug === citySlug);
/** Gare, aéroport ou destination, prêt pour le champ d'adresse. */
export function bookingPlace(slug: string | undefined | null) {
  const hub = hubBySlug(slug);
  if (hub) return hubPlace(hub);
  const d = DESTINATIONS.find((x) => x.slug === slug);
  return d ? { label: d.label, lat: d.lat, lon: d.lon, kind: "poi" as const } : null;
}
