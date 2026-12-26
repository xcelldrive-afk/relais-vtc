import "server-only";
import { sqlOwner, withUser } from "@/lib/db";
import { isFact } from "./showcase-kinds";

/** Fiche publique du chauffeur (migration 0106). */
export async function getShowcase(driverId: string): Promise<string[]> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT facts FROM app.driver_showcases WHERE driver_id = ${driverId}`]);
  return ((rows as { facts: string[] }[])[0]?.facts ?? []).filter(isFact);
}

/** Les valeurs inconnues sont ignorées : la liste a pu changer pendant que la page était ouverte. */
export async function saveShowcase(driverId: string, facts: readonly unknown[]): Promise<void> {
  const known = [...new Set(facts.filter(isFact))];
  await withUser(driverId, (sql) => [sql`INSERT INTO app.driver_showcases (driver_id, facts) VALUES (${driverId}, ${known}::text[])
    ON CONFLICT (driver_id) DO UPDATE SET facts = EXCLUDED.facts, updated_at = now()`]);
}

/** Un simple plus sur les pages publiques : en panne, elles s'affichent sans ces informations. */
export async function publicFacts(slug: string | null = null): Promise<Map<string, string[]>> {
  try {
    const rows = (await sqlOwner()`SELECT slug, facts FROM app.public_showcases(${slug})`) as { slug: string; facts: string[] }[];
    return new Map(rows.map((r) => [r.slug, r.facts.filter(isFact)]));
  } catch {
    return new Map();
  }
}
