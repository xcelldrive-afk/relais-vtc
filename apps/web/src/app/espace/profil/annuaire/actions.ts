"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { readTerritories, saveTerritories } from "@/lib/drivers/territories";
import { field, type FormState } from "@/lib/form-state";

export async function saveTerritoriesAction(_previous: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const t = readTerritories(field(form, "department"), form.getAll("cities").filter((c): c is string => typeof c === "string"));
  if ("error" in t) return t;
  try {
    await saveTerritories(driverId, t);
  } catch {
    return { error: "Impossible d'enregistrer. Réessaie dans un instant." };
  }
  revalidatePath("/espace/profil/annuaire");
  return { info: "C'est enregistré. L'annuaire est à jour." };
}
