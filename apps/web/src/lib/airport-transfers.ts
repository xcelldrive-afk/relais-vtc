import { hubDepartment, regionOfDepartment, TRANSPORT_HUBS, type Hub } from "@relais/shared";
import { groupByCity, type DirectoryEntry } from "./directory";
import { IATA, regionPath } from "./region-content";

export const AIRPORT_TRANSFERS = "/trajets/transfert-aeroport";
export const HOTEL_TRANSFERS = "/trajets/transfert-aeroport-hotel";
export const NANTES_HOTEL_TRANSFERS = "/trajets/transfert-aeroport-hotel/nantes";
export const BOOKING_HOTEL_GUIDE = "/guides/transfert-aeroport-booking";
export const TRANSFER_PATHS = [AIRPORT_TRANSFERS, HOTEL_TRANSFERS, NANTES_HOTEL_TRANSFERS] as const;
export type TransferMode = "airports" | "hotels" | "nantes";

const featured = ["aeroport-nantes-atlantique", "aeroport-paris-charles-de-gaulle", "aeroport-paris-orly", "aeroport-lyon-saint-exupery", "aeroport-nice-cote-d-azur", "aeroport-marseille-provence", "aeroport-toulouse-blagnac", "aeroport-bordeaux-merignac", "aeroport-de-rennes", "aeroport-de-brest-bretagne"];

export type AirportEntry = { hub: Hub; iata: string; detail: string; drivers: number; bookable: boolean; regionHref: string; from: string; to: string };

/** Les départs/arrivées se réservent dans le comparateur existant, jamais par un prix inventé. */
export function airportEntries(drivers: DirectoryEntry[], orders: boolean): AirportEntry[] {
  const cities = new Map(groupByCity(drivers).map(c => [c.slug, c.drivers.length]));
  return TRANSPORT_HUBS.filter(h => h.kind === "aeroport").flatMap(h => {
    const region = regionOfDepartment(hubDepartment(h));
    if (!region) return [];
    const count = cities.get(h.citySlug) ?? 0;
    return [{ hub: h, iata: IATA[h.slug] ?? "", detail: region.name, drivers: count, bookable: count > 0 || orders, regionHref: `${regionPath(region.slug)}#${h.slug}`, from: `/reserver?depuis=${h.slug}`, to: `/reserver?vers=${h.slug}` }];
  }).sort((a,b) => Number(b.bookable)-Number(a.bookable) || (featured.includes(a.hub.slug) ? featured.indexOf(a.hub.slug) : featured.length) - (featured.includes(b.hub.slug) ? featured.indexOf(b.hub.slug) : featured.length) || a.hub.name.localeCompare(b.hub.name, "fr"));
}
