"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { resetTemplate, saveTemplate, TemplateInputError } from "@/lib/drivers/messages";
import { field, type FormState } from "@/lib/form-state";

function message(e: TemplateInputError): string {
  if (e.reason === "unknown") return `Repère inconnu : ${e.detail}. Utilise seulement ceux de la liste.`;
  if (e.reason === "empty") return "Écris un message, ou garde le texte par défaut.";
  if (e.reason === "too_long") return "600 caractères au plus.";
  return "Message introuvable.";
}

export async function saveTemplateAction(lang: string, step: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await saveTemplate(driverId, lang, step, field(form, "body"));
  } catch (e) {
    if (e instanceof TemplateInputError) return { error: message(e) };
    throw e;
  }
  revalidatePath("/espace/messages");
  return { info: "Message enregistré." };
}

export async function resetTemplateAction(lang: string, step: string): Promise<void> {
  const driverId = await driverIdOrRedirect();
  await resetTemplate(driverId, lang, step);
  revalidatePath("/espace/messages");
}
