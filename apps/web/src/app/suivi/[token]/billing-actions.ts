"use server";

import { revalidatePath } from "next/cache";
import { readBilling, setClientBilling } from "@/lib/documents/client-billing";
import { field, type FormState } from "@/lib/form-state";

export async function saveBillingAction(token: string, _prev: FormState, form: FormData): Promise<FormState> {
  const b = readBilling(field(form, "company"), field(form, "address"), field(form, "siret"));
  if (typeof b === "string") return { error: b };
  if (!(await setClientBilling(token, b))) return { error: "La facture est déjà établie, ou la course n’est plus en cours. Demandez au chauffeur." };
  revalidatePath(`/suivi/${encodeURIComponent(token)}`);
  return { info: b.company ? `La facture sera au nom de ${b.company}.` : "La facture sera à votre nom." };
}
