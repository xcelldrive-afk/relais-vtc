"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { saveShowcase } from "@/lib/drivers/showcase";
import type { FormState } from "@/lib/form-state";

export async function saveShowcaseAction(_previous: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await saveShowcase(driverId, form.getAll("facts"));
  } catch {
    return { error: "Impossible d'enregistrer. Réessaie dans un instant." };
  }
  revalidatePath("/espace/profil/fiche");
  return { info: "C'est enregistré. Ta page est à jour." };
}
