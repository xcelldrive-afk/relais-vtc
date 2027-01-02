/**
 * Annuaire public : chauffeurs vérifiés, listés, réservables en ligne, regroupés par ville et par département.
 * Aucune note ni avis, ni téléphone ni adresse : la page de chaque chauffeur sert à réserver.
 */
import { cache } from "react";
import { cityBySlug, departmentByCode, departmentBySlug, placeSlug, type Department, type Region } from "@relais/shared";
import { sqlOwner } from "@/lib/db";

export type DirectoryEntry = {
  slug: string;
  company: string;
  city: string;
  vehicle: string | null;
  category: string | null;
  seats: number | null;
  /** Minimum de course de la grille du chauffeur (prix réel, « à partir de »). */
  minimumCents: number;
  since: Date;
  /** Clé de la photo principale du véhicule (seau privé : adresse signée à l'affichage). */
  photoKey: string | null;
  /** Département et autres villes choisis par le chauffeur (0091) ; absents avant la migration. */
  department?: string | null;
  cities?: string[];
};

export type DirectoryCity = { slug: string; name: string; drivers: DirectoryEntry[] };
export type DirectoryDepartment = { department: Department; drivers: DirectoryEntry[]; cities: DirectoryCity[] };

export const citySlug = placeSlug;

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_m, sep: string, c: string) => sep + c.toUpperCase());

/** Nom affiché d'une ville : une écriture saisie avec des minuscules, sinon la version en majuscules adoucie. */
export function cityLabel(variants: string[]): string {
  const mixed = variants.find((v) => v !== v.toUpperCase());
  return (mixed ?? titleCase(variants[0] ?? "")).trim();
}

type Row = {
  slug: string; company_name: string; city: string; vehicle_label: string | null; vehicle_category: string | null; seats: number | null;
  minimum_cents: number | string; since: string | Date; vehicle_photo?: string | null;
  department?: string | null; cities?: string[] | null;
};

/** Une seule lecture par page, même si les métadonnées et le contenu la demandent chacun. */
export const getDirectory = cache(async (): Promise<DirectoryEntry[]> => {
  const rows = (await sqlOwner()`SELECT * FROM app.public_directory()`) as Row[];
  return rows.map((r) => ({
    slug: r.slug, company: r.company_name, city: r.city.trim(), vehicle: r.vehicle_label, category: r.vehicle_category,
    seats: r.seats === null ? null : Number(r.seats), minimumCents: Number(r.minimum_cents), since: new Date(r.since),
    photoKey: r.vehicle_photo ?? null, department: departmentByCode(r.department)?.code ?? null, cities: (r.cities ?? []).filter((c) => cityBySlug(c)),
  }));
});

/** Pour les pages gardées en mémoire. Sans base à la construction (tests), elles naissent sans chauffeur ; en ligne, une panne garde la dernière page juste au lieu d'annoncer zéro. */
export const getStaticDirectory = (): Promise<DirectoryEntry[]> => getDirectory().catch((error: unknown) => { if (process.env.NEXT_PHASE === "phase-production-build") return []; throw error; });

/** Un chauffeur figure dans sa ville, puis dans les villes qu'il a choisies. Ceux de la ville passent en premier. */
export function groupByCity(entries: DirectoryEntry[]): DirectoryCity[] {
  const map = new Map<string, { names: string[]; local: DirectoryEntry[]; visiting: DirectoryEntry[] }>();
  const at = (slug: string) => map.get(slug) ?? map.set(slug, { names: [], local: [], visiting: [] }).get(slug)!;
  for (const e of entries) {
    const home = citySlug(e.city);
    if (home) { at(home).names.push(e.city); at(home).local.push(e); }
    for (const slug of new Set(e.cities ?? [])) if (slug !== home) at(slug).visiting.push(e);
  }
  return [...map.entries()]
    .map(([slug, g]) => ({ slug, name: cityBySlug(slug)?.name ?? cityLabel(g.names), drivers: [...g.local, ...g.visiting] }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

export async function getCity(slug: string): Promise<DirectoryCity | null> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 60) return null;
  return groupByCity(await getDirectory()).find((c) => c.slug === slug) ?? null;
}

/** Départements d'un chauffeur : celui qu'il a choisi, et ceux de ses villes connues. */
export function departmentsOf(e: DirectoryEntry): Set<string> {
  const codes = [e.department, cityBySlug(citySlug(e.city))?.department, ...(e.cities ?? []).map((c) => cityBySlug(c)?.department)];
  return new Set(codes.filter((c): c is string => !!c));
}

export function groupByDepartment(entries: DirectoryEntry[]): DirectoryDepartment[] {
  const map = new Map<string, DirectoryEntry[]>();
  for (const e of entries) for (const code of departmentsOf(e)) map.set(code, [...(map.get(code) ?? []), e]);
  const cities = groupByCity(entries);
  return [...map.entries()]
    .map(([code, drivers]) => ({
      department: departmentByCode(code)!, drivers,
      // Une petite commune absente de la liste suit le département de ses chauffeurs.
      cities: cities.filter((c) => { const known = cityBySlug(c.slug); return known ? known.department === code : c.drivers.some((d) => citySlug(d.city) === c.slug && d.department === code); }),
    }))
    .sort((a, b) => a.department.name.localeCompare(b.department.name, "fr"));
}

export async function getDepartment(slug: string, read: () => Promise<DirectoryEntry[]> = getDirectory): Promise<DirectoryDepartment | null> {
  const d = departmentBySlug(slug);
  return d ? groupByDepartment(await read()).find((x) => x.department.code === d.code) ?? null : null;
}

export type DirectoryFilters = { q: string; category: string; passengers: number };
/** Recherche par ville, département (nom ou numéro) ou nom de société. Une capacité inconnue reste affichée, en dernier. */
export function searchDirectory(entries: DirectoryEntry[], f: DirectoryFilters): DirectoryEntry[] {
  const q = placeSlug(f.q), code = f.q.trim().toUpperCase();
  const match = (e: DirectoryEntry) => {
    if (!q) return true;
    const codes = departmentsOf(e);
    if (codes.has(code)) return true;
    const names = [e.company, e.city, ...(e.cities ?? []), ...[...codes].map((c) => departmentByCode(c)!.name)];
    return names.some((n) => placeSlug(n).split("-").some((_w, i, words) => words.slice(i).join("-").startsWith(q)));
  };
  return entries
    .filter((e) => match(e) && (!f.category || e.category === f.category) && (e.seats === null || e.seats >= f.passengers))
    .sort((a, b) => Number(a.seats === null) - Number(b.seats === null) || a.company.localeCompare(b.company, "fr"));
}

/** Chauffeurs réservables d'une région : ceux d'un de ses départements. */
export const driversOfRegion = (entries: DirectoryEntry[], r: Region): DirectoryEntry[] => entries.filter((e) => [...departmentsOf(e)].some((c) => r.departments.includes(c)));
