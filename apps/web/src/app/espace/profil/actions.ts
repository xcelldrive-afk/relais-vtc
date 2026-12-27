"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { ProfileEditError, saveProfile, type ProfileField } from "@/lib/drivers/profile";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<ProfileField, string> = {
  companyName: "Nom de la société : entre 2 et 80 caractères.",
  city: "Ville : entre 2 et 60 caractères.",
  phone: "Téléphone illisible (ex. 06 12 34 56 78 ou +44…).",
  commission: "Commission : un nombre entre 5 et 20 (ex. 10 ou 12,5).",
  gbpUrl: "Fiche Google : colle le lien de partage de ta fiche (il commence par https://g.page, https://maps.app.goo.gl ou https://www.google.com).",
};

export async function saveProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await saveProfile(driverId, {
      companyName: field(form, "companyName"), city: field(form, "city"), phone: field(form, "phone"),
      commission: field(form, "commission"), gbpUrl: field(form, "gbpUrl"), listed: field(form, "listed"),
    });
  } catch (e) {
    if (e instanceof ProfileEditError) return { error: MESSAGES[e.field] };
    throw e;
  }
  revalidatePath("/espace");
  revalidatePath("/espace/profil");
  revalidatePath("/chauffeurs", "layout");
  return { info: "Profil enregistré." };
}
