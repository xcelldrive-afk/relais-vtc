"use server";

import { revalidatePath } from "next/cache";
import { scheduleAlerts } from "@/lib/alerts";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { answerIssue, IssueError, type IssueReason } from "@/lib/rides/issues";

const MESSAGES: Record<IssueReason, string> = {
  invalid: "Écris ta réponse (1 000 caractères au plus).",
  closed: "Ce dossier est déjà réglé.",
  limit: "Trop de messages.",
  not_found: "Ce dossier n'est plus ouvert pour toi.",
};

export async function answerIssueAction(bookingId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await answerIssue(driverId, bookingId, field(form, "message"));
  } catch (e) {
    if (e instanceof IssueError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  scheduleAlerts();
  revalidatePath(`/espace/courses/${bookingId}`);
  return { info: "Réponse envoyée. Le client la lit sur sa page de suivi." };
}
