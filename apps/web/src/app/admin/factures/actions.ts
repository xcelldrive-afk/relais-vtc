"use server";

import { revalidatePath } from "next/cache";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { setBillingLive } from "@/lib/documents/live";
import { field, type FormState } from "@/lib/form-state";

export async function setLiveAction(_prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await adminIdOrNotFound(), live = field(form, "live") === "oui", checked = field(form, "checked") === "oui";
  if (live && !checked) return { error: "Coche la case : ton comptable doit avoir validé un exemple de facture." };
  await setBillingLive(adminId, live, checked);
  revalidatePath("/admin/factures");
  return { info: live ? "Les prochaines factures sont réelles." : "Les prochaines factures sont des essais." };
}
