"use server";

import { driverIdOrRedirect } from "@/lib/driver-guard";
import { BillingInputError, saveBilling, type BillingField } from "@/lib/drivers/billing";
import { field, type FormState } from "@/lib/form-state";
import { hasFullApp } from "@/lib/pilot-config";

const MESSAGES: Record<BillingField, string> = {
  address: "Adresse : indique l'adresse de ton entreprise (rue, code postal, ville).",
  siret: "SIRET : 14 chiffres, sans lettres.",
  vatRegime: "Choisis ton régime de TVA.",
  vatNumber: "Numéro de TVA : FR suivi de 11 caractères (obligatoire si tu factures la TVA).",
  vtcRegistry: "Numéro d'inscription au registre VTC : entre 5 et 40 caractères.",
  vehicle: "Véhicule : indique la marque et le modèle avec l'immatriculation.",
  plate: "Immatriculation : entre 4 et 15 caractères (ex. AB-123-CD).",
};

export async function saveBillingAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await saveBilling(driverId, {
      address: field(form, "address"), siret: field(form, "siret"), vatRegime: field(form, "vatRegime"), vatNumber: field(form, "vatNumber"),
      vtcRegistry: field(form, "vtcRegistry"),
      ...(hasFullApp(process.env) ? {} : { make: field(form, "make"), model: field(form, "model"), plate: field(form, "plate") }),
    });
  } catch (e) {
    if (e instanceof BillingInputError) return { error: MESSAGES[e.field] };
    throw e;
  }
  return { info: "Informations de facturation enregistrées." };
}
