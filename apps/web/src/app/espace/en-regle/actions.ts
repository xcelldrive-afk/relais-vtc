"use server";

import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { ComplianceError, saveCompliance, type ComplianceField } from "@/lib/drivers/compliance";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<ComplianceField, string> = {
  vtcRegistry: "Registre VTC : recopie le numéro de ton attestation d’inscription.",
  siret: "SIRET : un chiffre est faux. Vérifie les 14 chiffres.",
  address: "Adresse : rue, code postal et ville.",
  phone: "Téléphone illisible, par exemple 06 12 34 56 78.",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveComplianceAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect(), course = field(form, "course");
  try {
    await saveCompliance(driverId, { vtcRegistry: field(form, "vtcRegistry"), siret: field(form, "siret"), address: field(form, "address"), phone: field(form, "phone") });
  } catch (e) {
    if (e instanceof ComplianceError) return { error: MESSAGES[e.field] };
    throw e;
  }
  redirect(UUID.test(course) ? `/espace/courses/${course}/bon` : "/espace/en-regle");
}
