"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { parseWhatsAppChoice, whatsAppPreferenceEnabled } from "@/lib/drivers/whatsapp-preference";
import { saveWhatsAppPreference } from "@/lib/drivers/whatsapp-settings";
import type { FormState } from "@/lib/form-state";

export async function saveWhatsAppChoiceAction(_previous: FormState, form: FormData): Promise<FormState> {
  if (!whatsAppPreferenceEnabled(process.env)) return { error: "Ce réglage n’est pas encore disponible." };
  const id = await driverIdOrRedirect();
  const choice = parseWhatsAppChoice(form.get("choice"));
  if (choice === null || form.getAll("choice").length !== 1) return { error: "Choisis une seule option." };
  try { await saveWhatsAppPreference(id, choice); }
  catch { return { error: "Le réglage n’a pas été enregistré. Réessaie." }; }
  revalidatePath("/espace/profil/assistant");
  return { info: choice ? "Préférence enregistrée. Ton compte WhatsApp n’est pas encore connecté." : "Accord retiré. WhatsApp reste désactivé." };
}
