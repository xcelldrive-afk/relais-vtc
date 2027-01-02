import "server-only";
import { withUser } from "@/lib/db";

/** Étapes faites, lues sous la session du chauffeur (migration 0108). */
export async function getReadySteps(driverId: string): Promise<string[]> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT app.my_ready_steps() AS done`]);
  return (rows as { done: string[] | null }[])[0]?.done ?? [];
}

/** Par chauffeur, pour l'administrateur ; vide si la lecture échoue : la liste des chauffeurs reste utilisable. */
export async function listReadySteps(adminId: string): Promise<Map<string, string[]>> {
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT driver_id, done FROM app.admin_ready_steps()`]);
    return new Map((rows as { driver_id: string; done: string[] }[]).map((r) => [r.driver_id, r.done]));
  } catch {
    return new Map();
  }
}
