/**
 * Territoires : desservi, ou en cours d'ouverture. Et la règle qui décide si un guide sans chauffeur mérite d'être proposé aux moteurs.
 * Une page desservie est proposée. Un guide seul l'est s'il a son contenu propre : repère d'arrivée, saison et travail (`territory-life.ts`).
 * Une page qui n'en aurait pas resterait ouverte aux visiteurs, avec ses liens, mais en noindex et hors du plan du site.
 */
import { REGIONS, type Department, type Region } from "@relais/shared";
import { departmentsOf, type DirectoryEntry } from "./directory";
import { DEPARTMENT_LIFE } from "./territory-life";
import { regionPath } from "./region-content";
import { departmentPath, type Crumb } from "./seo-paths";

/** Départements où un chauffeur est réservable aujourd'hui. */
export const servedDepartments = (drivers: DirectoryEntry[]): Set<string> => new Set(drivers.flatMap((d) => [...departmentsOf(d)]));
export const departmentIndexable = (code: string, served: boolean): boolean => served || !!DEPARTMENT_LIFE[code];

const FRANCE: Crumb = { name: "France", path: "/" };
export const regionCrumbs = (r: Region): Crumb[] => [FRANCE, { name: r.name, path: regionPath(r.slug) }];
/** France, région, département. Paris n'a pas de région à répéter : même règle pour tous. */
export function departmentCrumbs(d: Department): Crumb[] {
  const r = REGIONS.find((x) => x.departments.includes(d.code))!;
  return [...regionCrumbs(r), { name: d.name, path: departmentPath(d.slug) }];
}
export const cityCrumbs = (d: Department | null, city: { name: string; slug: string }): Crumb[] =>
  [...(d ? departmentCrumbs(d) : [FRANCE]), { name: d?.code === "75" && city.slug === "paris" ? "Chauffeurs à Paris" : city.name, path: `/chauffeurs/${city.slug}` }];
