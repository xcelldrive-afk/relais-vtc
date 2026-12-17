"use server";

import { redirect } from "next/navigation";
import { field, type FormState } from "@/lib/form-state";
import { cancelByClient, TrackingError } from "@/lib/tracking";

export async function cancelRideAction(token: string, _prev: FormState, form: FormData): Promise<FormState> {
  if (field(form, "confirm") !== "oui") return { error: "Cochez la case pour confirmer l'annulation." };
  try {
    await cancelByClient(token);
  } catch (e) {
    if (e instanceof TrackingError) {
      return { error: e.reason === "too_late" ? "L'annulation en ligne n'est plus possible. Appelez directement votre chauffeur." : "Ce lien de suivi n'est pas valable." };
    }
    throw e;
  }
  redirect(`/suivi/${encodeURIComponent(token)}`);
}
