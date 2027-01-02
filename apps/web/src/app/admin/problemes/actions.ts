"use server";

import { revalidatePath } from "next/cache";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { scheduleAlerts } from "@/lib/alerts";
import { field, type FormState } from "@/lib/form-state";
import { answerAsAdmin, IssueError, type IssueReason } from "@/lib/rides/issues";

const MESSAGES: Record<IssueReason, string> = {
  invalid: "Écris ta réponse (1 000 caractères au plus).", closed: "Ce dossier est déjà réglé.", limit: "Trop de messages.", not_found: "Dossier introuvable, ou le client n'a pas demandé d'aide.",
};

export async function answerAsAdminAction(bookingId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await adminIdOrNotFound();
  const resolve = field(form, "resolve") === "oui";
  try {
    await answerAsAdmin(adminId, bookingId, field(form, "message"), resolve);
  } catch (e) {
    if (e instanceof IssueError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  scheduleAlerts();
  revalidatePath("/admin/problemes");
  return { info: resolve ? "Réponse envoyée, dossier fermé." : "Réponse envoyée." };
}
