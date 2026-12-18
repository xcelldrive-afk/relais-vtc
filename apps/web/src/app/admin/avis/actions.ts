"use server";

import { redirect } from "next/navigation";
import { hideReview, ReviewError } from "@/lib/admin";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { field } from "@/lib/form-state";

export async function hideReviewAction(form: FormData): Promise<void> {
  const adminId = await adminIdOrNotFound();
  try {
    await hideReview(adminId, field(form, "id"), field(form, "reason"));
  } catch (e) {
    if (!(e instanceof ReviewError)) throw e;
    redirect(`/admin/avis?erreur=${e.reason}`);
  }
  redirect("/admin/avis?fait=1");
}
