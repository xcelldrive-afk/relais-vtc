"use server";

import { revalidatePath } from "next/cache";
import { ClientInputError, updateClient, type ClientField } from "@/lib/clients";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<ClientField, string> = {
  fullName: "Nom : entre 2 et 120 caractères.",
  phone: "Téléphone : chiffres seulement, avec + pour l'international (6 à 20 chiffres).",
  email: "E-mail : adresse invalide.",
  billingAddress: "Adresse de facturation : rue, code postal et ville.",
  billingSiret: "SIREN ou SIRET illisible : 9 ou 14 chiffres.",
  notes: "Notes : 1000 caractères au plus.",
};

export async function updateClientAction(clientId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    const ok = await updateClient(driverId, clientId, {
      fullName: field(form, "fullName"), phone: field(form, "phone"), email: field(form, "email"),
      company: field(form, "company"), notes: field(form, "notes"), billingAddress: field(form, "billingAddress"), billingSiret: field(form, "billingSiret"),
    });
    if (!ok) return { error: "Ce client est introuvable." };
  } catch (e) {
    if (e instanceof ClientInputError) return { error: MESSAGES[e.field] };
    throw e;
  }
  revalidatePath(`/espace/clients/${clientId}`);
  return { info: "Fiche client enregistrée." };
}
