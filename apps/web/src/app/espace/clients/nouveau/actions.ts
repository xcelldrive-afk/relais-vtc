"use server";
import { redirect } from "next/navigation";
import { ClientInputError, createClient, type ClientField } from "@/lib/clients";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { hasFullApp } from "@/lib/pilot-config";

const MESSAGES: Record<ClientField, string> = {
  fullName: "Nom : entre 2 et 120 caractères.",
  phone: "Téléphone : 6 à 20 chiffres, avec + pour l’international.",
  email: "E-mail : adresse invalide.",
  billingAddress: "Adresse de facturation : rue, code postal et ville.",
  billingSiret: "SIREN ou SIRET illisible : 9 ou 14 chiffres.",
  notes: "Notes : 1 000 caractères au plus.",
};

export async function addClientAction(requestId: string, _previous: FormState, form: FormData): Promise<FormState> {
  if (!hasFullApp(process.env)) return { error: "Fonction pas encore ouverte." };
  const driverId = await driverIdOrRedirect();
  let result: Awaited<ReturnType<typeof createClient>>;
  try {
    result = await createClient(driverId, requestId, {
      fullName: field(form, "fullName"), phone: field(form, "phone"), email: field(form, "email"),
      company: field(form, "company"), notes: field(form, "notes"),
    });
  } catch (e) {
    if (e instanceof ClientInputError) return { error: MESSAGES[e.field] };
    return { error: "Enregistrement non confirmé. Réessaie avec les mêmes informations, sans créer une autre fiche." };
  }
  if (result.status === "duplicate") return { error: "Une fiche ressemble déjà à ce client. Vérifie Mes clients avant de recommencer." };
  if (result.status !== "saved") return { error: "Cette tentative ne peut plus être modifiée. Reviens à Mes clients." };
  redirect(`/espace/clients/${result.id}`);
}
