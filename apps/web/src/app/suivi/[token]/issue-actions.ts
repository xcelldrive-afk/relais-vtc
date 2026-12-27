"use server";

import { revalidatePath } from "next/cache";
import { scheduleAlerts } from "@/lib/alerts";
import { field, type FormState } from "@/lib/form-state";
import { IssueError, stepIssue, writeIssue, type IssueReason } from "@/lib/rides/issues";

const MESSAGES: Record<IssueReason, string> = {
  invalid: "Choisissez un motif et écrivez votre message (1 000 caractères au plus).",
  closed: "Ce n'est plus possible depuis cette page. Appelez votre chauffeur.",
  limit: "Vous avez envoyé beaucoup de messages. Attendez une réponse, ou appelez votre chauffeur.",
  not_found: "Ce lien de suivi n'est pas valable.",
};

async function run(token: string, work: () => Promise<void>, info: string): Promise<FormState> {
  try {
    await work();
  } catch (e) {
    if (e instanceof IssueError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  scheduleAlerts();
  revalidatePath(`/suivi/${encodeURIComponent(token)}`);
  return { info };
}

export async function writeIssueAction(token: string, _prev: FormState, form: FormData): Promise<FormState> {
  return run(token, () => writeIssue(token, field(form, "kind"), field(form, "message")), "Message envoyé. La réponse s'affichera ici.");
}
export async function stepIssueAction(token: string, _prev: FormState, form: FormData): Promise<FormState> {
  return field(form, "step") === "escalate"
    ? run(token, () => stepIssue(token, "escalate"), "Relais VTC est prévenu et lit votre échange.")
    : run(token, () => stepIssue(token, "resolved"), "Dossier fermé. Merci.");
}
