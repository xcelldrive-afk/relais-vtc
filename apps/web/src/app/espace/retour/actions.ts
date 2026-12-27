"use server";

import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { FeedbackError, sendFeedback } from "@/lib/feedback";
import { field, type FormState } from "@/lib/form-state";

export async function sendFeedbackAction(_prev: FormState, form: FormData): Promise<FormState> {
  const userId = await driverIdOrRedirect();
  try {
    await sendFeedback(userId, { kind: field(form, "kind"), page: field(form, "page"), message: field(form, "message") });
  } catch (e) {
    if (e instanceof FeedbackError) return { error: "Décris le problème ou l'idée en quelques mots (2 000 caractères au plus)." };
    throw e;
  }
  redirect("/espace/retour?envoye=1");
}
