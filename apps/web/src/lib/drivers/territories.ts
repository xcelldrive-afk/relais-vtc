import "server-only";
import { cityBySlug, departmentByCode, MAX_CITIES } from "@relais/shared";
import { withUser } from "@/lib/db";

export type Territories = { department: string | null; cities: string[]; city: string | null; listed: boolean };

/** Où le chauffeur apparaît dans l'annuaire ; null si la migration 0091 n'est pas appliquée. */
export async function getTerritories(driverId: string): Promise<Territories | null> {
  try {
    const [rows] = await withUser(driverId, (sql) => [
      sql`SELECT d.city, d.listed, t.department, t.cities FROM app.drivers d LEFT JOIN app.driver_territories t ON t.driver_id = d.id WHERE d.id = ${driverId}`,
    ]);
    const r = (rows as { city: string | null; listed: boolean; department: string | null; cities: string[] | null }[])[0];
    return r ? { city: r.city, listed: r.listed, department: r.department, cities: r.cities ?? [] } : null;
  } catch (e) {
    if ((e as { code?: string }).code === "42P01") return null;
    throw e;
  }
}

/** Ne garde que des villes et un département de la liste ; un message si la sélection n'est pas possible. */
export function readTerritories(department: string, cities: string[]): { department: string; cities: string[] } | { error: string } {
  if (!departmentByCode(department)) return { error: "Choisis ton département." };
  const known = [...new Set(cities)];
  if (known.some((c) => !cityBySlug(c))) return { error: "Une ville n'est pas dans la liste. Recharge la page." };
  if (known.length > MAX_CITIES) return { error: `Choisis ${MAX_CITIES} villes au plus : celles où tu prends vraiment des clients.` };
  return { department, cities: known };
}

export async function saveTerritories(driverId: string, t: { department: string; cities: string[] }): Promise<void> {
  await withUser(driverId, (sql) => [
    sql`INSERT INTO app.driver_territories (driver_id, department, cities) VALUES (${driverId}, ${t.department}, ${t.cities}::text[])
        ON CONFLICT (driver_id) DO UPDATE SET department = EXCLUDED.department, cities = EXCLUDED.cities, updated_at = now()`,
  ]);
}
