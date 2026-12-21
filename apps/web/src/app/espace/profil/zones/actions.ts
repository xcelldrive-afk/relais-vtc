"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import type { FormState } from "@/lib/form-state";
import { isDriverPilot } from "@/lib/pilot-config";

const zoneCodes = ["nantes", "brest", "tours"];

export async function savePickupZones(_previous: FormState, form: FormData): Promise<FormState> {
  if (!isDriverPilot(process.env)) notFound();
  const driverId = await driverIdOrRedirect();
  const selected = form.getAll("zones");
  if (selected.length > zoneCodes.length || selected.some((zone) => typeof zone !== "string" || !zoneCodes.includes(zone))) {
    return { error: "Sélection de zones non reconnue." };
  }
  const zones = zoneCodes.filter((zone) => selected.includes(zone));
  try {
    await withUser(driverId, (sql) => [
      sql`INSERT INTO app.driver_pickup_zones (driver_id, zones) VALUES (${driverId}, ${zones}::text[])
        ON CONFLICT (driver_id) DO UPDATE SET zones = EXCLUDED.zones`,
    ]);
  } catch {
    return { error: "Impossible d’enregistrer les zones. Réessaie dans un instant." };
  }
  revalidatePath("/espace/profil/zones");
  return { info: zones.length ? "Zones enregistrées." : "Aucune zone déclarée." };
}
