/**
 * Annuaire public : chauffeurs vérifiés, listés, réservables en ligne, regroupés par ville.
 * Aucune note ni avis, ni téléphone ni adresse : la page de chaque chauffeur sert à réserver.
 */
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
};

export type DirectoryCity = { slug: string; name: string; drivers: DirectoryEntry[] };

/** Ville → lien : minuscules, sans accents, mots séparés par des tirets (« Saint Herblain » = « saint-herblain »). */
export function citySlug(city: string): string {
  return city
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_m, sep: string, c: string) => sep + c.toUpperCase());

/** Nom affiché d'une ville : une écriture saisie avec des minuscules, sinon la version en majuscules adoucie. */
export function cityLabel(variants: string[]): string {
  const mixed = variants.find((v) => v !== v.toUpperCase());
  return (mixed ?? titleCase(variants[0] ?? "")).trim();
}

type Row = {
  slug: string; company_name: string; city: string; vehicle_label: string | null; vehicle_category: string | null; seats: number | null;
  minimum_cents: number | string; since: string | Date; vehicle_photo?: string | null;
};

export async function getDirectory(): Promise<DirectoryEntry[]> {
  const rows = (await sqlOwner()`SELECT * FROM app.public_directory()`) as Row[];
  return rows.map((r) => ({
    slug: r.slug, company: r.company_name, city: r.city.trim(), vehicle: r.vehicle_label, category: r.vehicle_category,
    seats: r.seats === null ? null : Number(r.seats), minimumCents: Number(r.minimum_cents), since: new Date(r.since),
    photoKey: r.vehicle_photo ?? null,
  }));
}

export function groupByCity(entries: DirectoryEntry[]): DirectoryCity[] {
  const map = new Map<string, { names: string[]; drivers: DirectoryEntry[] }>();
  for (const e of entries) {
    const key = citySlug(e.city);
    if (!key) continue;
    const g = map.get(key) ?? { names: [], drivers: [] };
    g.names.push(e.city);
    g.drivers.push(e);
    map.set(key, g);
  }
  return [...map.entries()]
    .map(([slug, g]) => ({ slug, name: cityLabel(g.names), drivers: g.drivers }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

export async function getCity(slug: string): Promise<DirectoryCity | null> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 60) return null;
  return groupByCity(await getDirectory()).find((c) => c.slug === slug) ?? null;
}
