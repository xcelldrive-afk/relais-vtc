"use server";

import { redirect } from "next/navigation";
import { ReviewError, reviewDriverDocument } from "@/lib/admin";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { field } from "@/lib/form-state";

export async function reviewDocumentAction(driverId: string, form: FormData): Promise<void> {
  const adminId = await adminIdOrNotFound();
  const decision=field(form,"decision");
  const base = `/admin/chauffeurs/${encodeURIComponent(driverId)}/pieces`;
  if((decision!=="valider"&&decision!=="refuser")||field(form,"confirm")!=="yes")redirect(`${base}?erreur=confirm`);
  const approve=decision==="valider";
  try {
    await reviewDriverDocument(adminId,driverId,field(form,"docId"),approve,field(form,"note"));
  } catch (e) {
    if (!(e instanceof ReviewError)) throw e;
    redirect(`${base}?erreur=${e.reason}`);
  }
  redirect(`${base}?fait=${approve ? "valide" : "refuse"}`);
}
