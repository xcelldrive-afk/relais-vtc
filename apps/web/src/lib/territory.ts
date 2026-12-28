/**
 * Territoires : desservi, ou en cours d'ouverture. Et la règle qui décide si un guide sans chauffeur mérite d'être proposé aux moteurs.
 * Une page desservie est proposée. Un guide seul ne l'est que s'il évite une vraie erreur d'arrivée (deux gares, gare hors de la ville, aéroport trompeur),
 * ou s'il réunit au moins deux autres faits propres : aéroport sur place, événement, meilleure gare dans le département voisin.
 * Les autres pages restent ouvertes aux visiteurs, avec leurs liens, mais en noindex et hors du plan du site.
 */
import { REGIONS, type Department, type Region } from "@relais/shared";
import { DEPARTMENT_CONTENT } from "./department-content";
import { DEPARTMENT_DATA } from "./department-data";
import { airportsNear, eventsIn } from "./department-view";
import { departmentsOf, type DirectoryEntry } from "./directory";
import { regionPath } from "./region-content";
import { departmentPath, type Crumb } from "./seo-paths";

export type GuideReason = "choix d'arrivée" | "aéroport sur place" | "événement" | "gare du département voisin";
/** Ce qu'un guide apporte de propre. Calculé, jamais déclaré. */
export function guideReasons(code: string): GuideReason[] {
  const c = DEPARTMENT_CONTENT[code]!, v = DEPARTMENT_DATA[code]!;
  return [
    ...(c.choice ? ["choix d'arrivée" as const] : []),
    ...(airportsNear(code).some((h) => h.inside) ? ["aéroport sur place" as const] : []),
    ...(eventsIn(code, "2026-12-28").length > 0 ? ["événement" as const] : []),
    ...(v.sites.some((s) => s[4] !== code && s[3] <= 50) ? ["gare du département voisin" as const] : []),
  ];
}
export const guideWorthIndexing = (code: string): boolean => { const r = guideReasons(code); return r.includes("choix d'arrivée") || r.length >= 2; };

/** Départements où un chauffeur est réservable aujourd'hui. */
export const servedDepartments = (drivers: DirectoryEntry[]): Set<string> => new Set(drivers.flatMap((d) => [...departmentsOf(d)]));
export const departmentIndexable = (code: string, served: boolean): boolean => served || guideWorthIndexing(code);

const FRANCE: Crumb = { name: "France", path: "/" };
export const regionCrumbs = (r: Region): Crumb[] => [FRANCE, { name: r.name, path: regionPath(r.slug) }];
/** France, région, département. Paris n'a pas de région à répéter : même règle pour tous. */
export function departmentCrumbs(d: Department): Crumb[] {
  const r = REGIONS.find((x) => x.departments.includes(d.code))!;
  return [...regionCrumbs(r), { name: d.name, path: departmentPath(d.slug) }];
}
export const cityCrumbs = (d: Department | null, city: { name: string; slug: string }): Crumb[] =>
  [...(d ? departmentCrumbs(d) : [FRANCE]), { name: d?.code === "75" && city.slug === "paris" ? "Chauffeurs à Paris" : city.name, path: `/chauffeurs/${city.slug}` }];
