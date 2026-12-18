"use server";

import { redirect } from "next/navigation";
import { ReviewError, reviewDocument } from "@/lib/admin";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { field } from "@/lib/form-state";

export async function reviewDocumentAction(driverId: string, form: FormData): Promise<void> {
  const adminId = await adminIdOrNotFound();
  const approve = field(form, "decision") === "valider";
  const base = `/admin/chauffeurs/${encodeURIComponent(driverId)}/pieces`;
  try {
    await reviewDocument(adminId, field(form, "docId"), approve, field(form, "note"));
  } catch (e) {
    if (!(e instanceof ReviewError)) throw e;
    redirect(`${base}?erreur=${e.reason}`);
  }
  redirect(`${base}?fait=${approve ? "valide" : "refuse"}`);
}
