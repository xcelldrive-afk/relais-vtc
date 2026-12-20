"use server";

import { redirect } from "next/navigation";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { FeedbackError, handleFeedback } from "@/lib/feedback";
import { field } from "@/lib/form-state";

export async function handleFeedbackAction(form: FormData): Promise<void> {
  const adminId = await adminIdOrNotFound();
  try {
    await handleFeedback(adminId, field(form, "id"), field(form, "answer"));
  } catch (e) {
    if (!(e instanceof FeedbackError)) throw e;
    redirect(`/admin/retours?erreur=${e.field}`);
  }
  redirect("/admin/retours?fait=1");
}
