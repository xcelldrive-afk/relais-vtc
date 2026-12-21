"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { isDriverPilot } from "@/lib/pilot-config";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveLuggageCapacity(_previous: FormState, form: FormData): Promise<FormState> {
  if (!isDriverPilot(process.env)) notFound();
  const driverId = await driverIdOrRedirect();
  const vehicle = field(form, "vehicle");
  const raw = form.get("capacity");
  if (!uuid.test(vehicle) || typeof raw !== "string" || (raw !== "" && !/^(?:[0-9]|1[0-2])$/.test(raw))) {
    return { error: "Indique entre 0 et 12 bagages, ou laisse le champ vide." };
  }
  const capacity = raw === "" ? null : Number(raw);
  try {
    const [rows] = await withUser(driverId, (sql) => [
      sql`UPDATE app.vehicles SET luggage_capacity = ${capacity}::smallint
        WHERE id = ${vehicle}::uuid AND driver_id = ${driverId}::uuid AND is_active RETURNING id`,
    ]);
    if (!rows.length) return { error: "Ce véhicule actif n’a pas été trouvé dans ton profil." };
  } catch {
    return { error: "Impossible d’enregistrer la capacité pour le moment." };
  }
  revalidatePath("/espace/profil/bagages");
  return { info: capacity === null ? "Capacité non renseignée." : "Capacité enregistrée." };
}
