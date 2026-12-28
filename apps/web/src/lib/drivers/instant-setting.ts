import "server-only";
import { withUser } from "@/lib/db";
import { INSTANT_LEADS } from "@/lib/instant";

/** Réglage du chauffeur, et ce qui empêcherait une confirmation automatique. null : migration 0117 absente. */
export type InstantSetting = { leadH: number | null; hasVehicle: boolean; hasLuggage: boolean; city: boolean };

export async function getInstantSetting(driverId: string): Promise<InstantSetting | null> {
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT d.instant_lead_h, NULLIF(btrim(d.city), '') IS NOT NULL AS city,
      EXISTS (SELECT 1 FROM app.vehicles v WHERE v.driver_id = d.id AND v.is_active) AS has_vehicle,
      EXISTS (SELECT 1 FROM app.vehicles v WHERE v.driver_id = d.id AND v.is_active AND v.luggage_capacity IS NOT NULL) AS has_luggage FROM app.drivers d WHERE d.id = ${driverId}`]);
    const r = (rows as { instant_lead_h: number | null; city: boolean; has_vehicle: boolean; has_luggage: boolean }[])[0];
    return r ? { leadH: r.instant_lead_h === null ? null : Number(r.instant_lead_h), hasVehicle: r.has_vehicle, hasLuggage: r.has_luggage, city: r.city } : null;
  } catch (e) {
    if ((e as { code?: string }).code === "42703") return null;
    throw e;
  }
}

/** « off » ou un délai de la liste ; undefined si la valeur n'est pas prévue. */
export function readLead(value: string): number | null | undefined {
  if (value === "off") return null;
  return INSTANT_LEADS.find((h) => String(h) === value);
}

export async function saveInstantSetting(driverId: string, leadH: number | null): Promise<void> {
  await withUser(driverId, (sql) => [sql`UPDATE app.drivers SET instant_lead_h = ${leadH}::smallint WHERE id = ${driverId}`]);
}
