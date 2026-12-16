"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createDriverProfile, ProfileInputError } from "@/lib/drivers/create-profile";
import { field, type FormState } from "@/lib/form-state";

const FIELD_MESSAGES = {
  companyName: "Indique le nom de ta société (2 à 80 caractères).",
  city: "Indique ta ville.",
  phone: "Numéro de téléphone illisible.",
} as const;

export async function completeProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  try {
    await createDriverProfile(user, {
      companyName: field(form, "companyName"),
      city: field(form, "city"),
      phone: field(form, "phone") || undefined,
    });
  } catch (e) {
    if (e instanceof ProfileInputError) return { error: FIELD_MESSAGES[e.field] };
    throw e;
  }
  redirect("/espace");
}
