"use server";

import { revalidatePath } from "next/cache";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { decideIntro, IntroError } from "@/lib/drivers/intro";
import { field, type FormState } from "@/lib/form-state";

export async function decideIntroAction(driverId: string, text: string, _prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await adminIdOrNotFound(), publish = field(form, "choix") === "publier";
  try {
    await decideIntro(adminId, driverId, text, publish ? null : field(form, "reason"));
  } catch (e) {
    if (e instanceof IntroError) return { error: e.reason === "changed" ? "Le chauffeur a changé son texte entre-temps. Recharge la page." : "Indique ce qu'il faut corriger (3 à 300 caractères)." };
    throw e;
  }
  revalidatePath("/admin/presentations");
  return { info: publish ? "Présentation publiée." : "Le chauffeur est prévenu." };
}
