"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { setPortal } from "@/lib/partner-portal";
import { PartnerInputError, updatePartner } from "@/lib/partners";
import { PARTNER_MESSAGES } from "../messages";

export async function updatePartnerAction(partnerId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    const ok = await updatePartner(driverId, partnerId, {
      name: field(form, "name"), kind: field(form, "kind"), contactName: field(form, "contactName"), phone: field(form, "phone"),
      email: field(form, "email"), commission: field(form, "commission"), notes: field(form, "notes"),
      active: form.get("active") === "on" ? "true" : "false",
    });
    if (!ok) return { error: "Ce partenaire est introuvable." };
  } catch (e) {
    if (e instanceof PartnerInputError) return { error: PARTNER_MESSAGES[e.field] };
    throw e;
  }
  revalidatePath(`/espace/partenaires/${partnerId}`);
  return { info: "Partenaire enregistré." };
}

/** Espace partenaire : ouvrir ou renouveler (open=1, nouveau lien) ou fermer (open=0). */
export async function portalAction(partnerId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const open = field(form, "open") === "1";
  const token = await setPortal(driverId, partnerId, open);
  if (open && !token) return { error: "Ce partenaire est introuvable." };
  revalidatePath(`/espace/partenaires/${partnerId}`);
  return { info: open ? "Nouveau lien créé. L'ancien lien ne marche plus." : "Accès fermé. Le lien ne marche plus." };
}
