"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { scheduleAlerts } from "@/lib/alerts";
import { AccessError, requestAccess } from "@/lib/business-access";
import { field, type FormState } from "@/lib/form-state";
import { hasFullApp } from "@/lib/pilot-config";

const MESSAGES: Record<AccessError["reason"], string> = {
  company: "Indiquez le nom de votre société (2 à 100 caractères).",
  siret: "Ce SIRET n’est pas valide. Il compte 14 chiffres et figure sur votre extrait Kbis ou vos factures.",
  contact: "Indiquez votre prénom et votre nom.",
  phone: "Numéro de téléphone illisible. Exemple : 02 40 12 34 56.",
};

export async function requestBusinessAccess(_prev: FormState, form: FormData): Promise<FormState> {
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?espace=entreprise");
  if (!user.emailVerified) return { error: "Vérifiez votre adresse e-mail avant de demander un accès." };
  try {
    await requestAccess(user, { company: field(form, "company"), siret: field(form, "siret"), contactName: field(form, "contact"), phone: field(form, "phone") });
  } catch (e) {
    return { error: e instanceof AccessError ? MESSAGES[e.reason] : "Demande non envoyée. Réessayez dans un instant." };
  }
  scheduleAlerts();
  revalidatePath("/entreprises");
  revalidatePath("/admin/entreprises");
  return { info: "Demande envoyée. Relais VTC vérifie votre société." };
}
