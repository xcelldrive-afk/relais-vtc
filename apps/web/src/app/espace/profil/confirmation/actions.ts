"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { readLead, saveInstantSetting } from "@/lib/drivers/instant-setting";
import { field, type FormState } from "@/lib/form-state";

export async function saveInstantAction(_previous: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const lead = readLead(field(form, "lead"));
  if (lead === undefined) return { error: "Choisis un réglage dans la liste." };
  try {
    await saveInstantSetting(driverId, lead);
  } catch {
    return { error: "Impossible d'enregistrer. Réessaie dans un instant." };
  }
  revalidatePath("/espace/profil/confirmation");
  return { info: lead === null ? "C'est enregistré. Tu réponds toi-même à chaque demande." : "C'est enregistré." };
}
