"use server";

import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { createPartner, PartnerInputError } from "@/lib/partners";
import { PARTNER_MESSAGES } from "./messages";

export async function createPartnerAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  let id: string;
  try {
    id = await createPartner(driverId, {
      name: field(form, "name"), kind: field(form, "kind"), contactName: field(form, "contactName"), phone: field(form, "phone"),
      email: field(form, "email"), commission: field(form, "commission"), notes: field(form, "notes"),
    });
  } catch (e) {
    if (e instanceof PartnerInputError) return { error: PARTNER_MESSAGES[e.field] };
    throw e;
  }
  redirect(`/espace/partenaires/${id}?nouveau=1`);
}
