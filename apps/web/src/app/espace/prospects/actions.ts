"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { addProspect, deleteProspect, markContacted, ProspectError, updateProspect } from "@/lib/prospects";

const MESSAGES: Record<string, string> = {
  name: "Nom de l'établissement : 2 à 120 caractères.",
  kind: "Choisis le type d'établissement.",
  contactName: "Nom du contact : 120 caractères au plus.",
  phone: "Numéro de téléphone illisible.",
  email: "Adresse e-mail illisible.",
  notes: "Notes : 1 000 caractères au plus.",
  status: "Choisis un statut.",
  not_found: "Prospect introuvable.",
  closed: "Plus de relance pour ce prospect.",
};
const message = (e: unknown) => {
  if (e instanceof ProspectError) return { error: MESSAGES[e.field] ?? "Vérifie le formulaire." };
  throw e;
};

const read = (form: FormData) => ({
  name: field(form, "name"),
  kind: field(form, "kind"),
  contactName: field(form, "contactName"),
  phone: field(form, "phone"),
  email: field(form, "email"),
  notes: field(form, "notes"),
});

export async function addProspectAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  let id: string;
  try {
    id = await addProspect(driverId, read(form));
  } catch (e) {
    return message(e);
  }
  redirect(`/espace/prospects/${id}`);
}

export async function updateProspectAction(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await updateProspect(driverId, id, { ...read(form), status: field(form, "status") });
  } catch (e) {
    return message(e);
  }
  revalidatePath(`/espace/prospects/${id}`);
  return { info: "Enregistré." };
}

const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }).format(d);

export async function contactedAction(id: string, _prev: FormState, _form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    const r = await markContacted(driverId, id);
    revalidatePath(`/espace/prospects/${id}`);
    return { info: r.nextFollowupAt ? `Noté. Prochaine relance le ${day(r.nextFollowupAt)}.` : "Noté. C'était la dernière relance." };
  } catch (e) {
    return message(e);
  }
}

export async function deleteProspectAction(id: string): Promise<void> {
  const driverId = await driverIdOrRedirect();
  await deleteProspect(driverId, id);
  redirect("/espace/prospects?supprime=1");
}
