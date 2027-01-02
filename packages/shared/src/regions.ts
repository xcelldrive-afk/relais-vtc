/** Les treize régions de France métropolitaine : une page par région, avec ses aéroports, ses gares et ses événements. */
import { TRANSPORT_HUBS, type Hub } from "./hubs";
import { cityBySlug } from "./territories";

export type Region = { code: string; slug: string; name: string; /** « en Bretagne », « dans le Grand Est ». */ inName: string; departments: readonly string[] };

export const REGIONS: readonly Region[] = [
  { code: "84", slug: "auvergne-rhone-alpes", name: "Auvergne-Rhône-Alpes", inName: "en Auvergne-Rhône-Alpes", departments: ["01", "03", "07", "15", "26", "38", "42", "43", "63", "69", "73", "74"] },
  { code: "27", slug: "bourgogne-franche-comte", name: "Bourgogne-Franche-Comté", inName: "en Bourgogne-Franche-Comté", departments: ["21", "25", "39", "58", "70", "71", "89", "90"] },
  { code: "53", slug: "bretagne", name: "Bretagne", inName: "en Bretagne", departments: ["22", "29", "35", "56"] },
  { code: "24", slug: "centre-val-de-loire", name: "Centre-Val de Loire", inName: "en Centre-Val de Loire", departments: ["18", "28", "36", "37", "41", "45"] },
  { code: "94", slug: "corse", name: "Corse", inName: "en Corse", departments: ["2A", "2B"] },
  { code: "44", slug: "grand-est", name: "Grand Est", inName: "dans le Grand Est", departments: ["08", "10", "51", "52", "54", "55", "57", "67", "68", "88"] },
  { code: "32", slug: "hauts-de-france", name: "Hauts-de-France", inName: "dans les Hauts-de-France", departments: ["02", "59", "60", "62", "80"] },
  { code: "11", slug: "ile-de-france", name: "Île-de-France", inName: "en Île-de-France", departments: ["75", "77", "78", "91", "92", "93", "94", "95"] },
  { code: "28", slug: "normandie", name: "Normandie", inName: "en Normandie", departments: ["14", "27", "50", "61", "76"] },
  { code: "75", slug: "nouvelle-aquitaine", name: "Nouvelle-Aquitaine", inName: "en Nouvelle-Aquitaine", departments: ["16", "17", "19", "23", "24", "33", "40", "47", "64", "79", "86", "87"] },
  { code: "76", slug: "occitanie", name: "Occitanie", inName: "en Occitanie", departments: ["09", "11", "12", "30", "31", "32", "34", "46", "48", "65", "66", "81", "82"] },
  { code: "52", slug: "pays-de-la-loire", name: "Pays de la Loire", inName: "dans les Pays de la Loire", departments: ["44", "49", "53", "72", "85"] },
  { code: "93", slug: "provence-alpes-cote-d-azur", name: "Provence-Alpes-Côte d'Azur", inName: "en Provence-Alpes-Côte d'Azur", departments: ["04", "05", "06", "13", "83", "84"] },
];

export const regionBySlug = (slug: string): Region | null => REGIONS.find((r) => r.slug === slug) ?? null;
export const regionOfDepartment = (code: string | null | undefined): Region | null => REGIONS.find((r) => !!code && r.departments.includes(code)) ?? null;

export const hubDepartment = (h: Hub): string | null => cityBySlug(h.citySlug)?.department ?? null;
export const hubsOfRegion = (r: Region): Hub[] => TRANSPORT_HUBS.filter((h) => r.departments.includes(hubDepartment(h) ?? ""));

/** Distance à vol d'oiseau, en kilomètres. */
export function crowKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const k = Math.PI / 180, x = (b.lon - a.lon) * k * Math.cos(((a.lat + b.lat) * k) / 2), y = (b.lat - a.lat) * k;
  return Math.round(6371 * Math.hypot(x, y));
}
