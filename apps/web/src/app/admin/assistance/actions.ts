"use server";

import { redirect } from "next/navigation";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { addCompany, AssistanceError, createMission, markMissionPaid } from "@/lib/assistance";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<string, string> = {
  name: "Nom de l'assisteur : 2 à 80 caractères.",
  paymentDays: "Délai de paiement : de 0 à 180 jours.",
  marginPct: "Marge : de 5 à 20 %.",
  contactEmail: "Adresse e-mail illisible.",
  acceptedFees: "Frais acceptés : 300 caractères au plus.",
  notes: "Notes : 1 000 caractères au plus.",
  duplicate: "Cet assisteur existe déjà.",
};
const MISSION_MESSAGES: Record<string, string> = {
  companyId: "Choisis un assisteur actif.",
  fileNumber: "Indique le numéro de dossier.",
  beneficiaryName: "Indique le nom du bénéficiaire.",
  beneficiaryPhone: "Téléphone du bénéficiaire illisible.",
  pickup: "Choisis le départ dans les suggestions.",
  dropoff: "Choisis l'arrivée dans les suggestions.",
  pickupAt: "Cette heure est déjà passée.",
  amountCents: "Montant accordé : de 1 € à 10 000 €.",
  duplicate: "Ce dossier est déjà saisi pour cet assisteur.",
  not_driver: "Ton compte chauffeur doit être vérifié pour détenir les missions.",
};

export async function addCompanyAction(_prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await adminIdOrNotFound();
  try {
    await addCompany(adminId, {
      name: field(form, "name"),
      paymentDays: field(form, "paymentDays"),
      marginPct: field(form, "marginPct"),
      acceptedFees: field(form, "acceptedFees"),
      contactEmail: field(form, "contactEmail"),
      notes: field(form, "notes"),
    });
  } catch (e) {
    if (e instanceof AssistanceError) return { error: MESSAGES[e.field] ?? "Vérifie le formulaire." };
    throw e;
  }
  redirect("/admin/assistance?ajoute=1");
}

export async function createMissionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await adminIdOrNotFound();
  let payload: unknown;
  try {
    payload = JSON.parse(field(form, "payload"));
  } catch {
    return { error: "Vérifie le formulaire." };
  }
  let bookingId: string;
  try {
    ({ bookingId } = await createMission(adminId, payload));
  } catch (e) {
    if (e instanceof AssistanceError) return { error: MISSION_MESSAGES[e.field] ?? "Vérifie le formulaire." };
    throw e;
  }
  redirect(`/espace/courses/${bookingId}?mission=1`);
}

export async function markPaidAction(form: FormData): Promise<void> {
  const adminId = await adminIdOrNotFound();
  try {
    await markMissionPaid(adminId, field(form, "id"), field(form, "paidOn"));
  } catch (e) {
    if (!(e instanceof AssistanceError)) throw e;
    redirect(`/admin/assistance?erreur=${e.field}`);
  }
  redirect("/admin/assistance?paye=1");
}
