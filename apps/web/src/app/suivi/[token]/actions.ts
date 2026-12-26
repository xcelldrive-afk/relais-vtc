"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { scheduleAlerts } from "@/lib/alerts";
import { field, type FormState } from "@/lib/form-state";
import { DelayError, reportDelayByClient, type DelayReason } from "@/lib/rides/delay";
import { cancelByClient, ReviewInputError, submitReview, TrackingError } from "@/lib/tracking";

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
  scheduleAlerts();
  redirect(`/suivi/${encodeURIComponent(token)}`);
}

const DELAY_MESSAGES: Record<DelayReason, string> = {
  time: "Indiquez une arrivée à venir, après l'heure prévue et 6 heures plus tard au maximum.",
  limit: "Vous avez déjà annoncé trois retards. Appelez directement votre chauffeur.",
  not_found: "Ce lien de suivi n'est pas valable.",
  closed: "Cette course n'est plus en attente. Appelez directement votre chauffeur.",
};

export async function reportDelayAction(token: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await reportDelayByClient(token, field(form, "until"));
  } catch (e) {
    if (e instanceof DelayError) return { error: DELAY_MESSAGES[e.reason] };
    throw e;
  }
  scheduleAlerts();
  revalidatePath(`/suivi/${encodeURIComponent(token)}`);
  return { info: "Votre chauffeur est prévenu." };
}

const REVIEW_MESSAGES: Record<ReviewInputError["reason"], string> = {
  rating: "Choisissez une note de 1 à 5 étoiles.",
  comment: "Votre commentaire est trop long (500 caractères au plus).",
  name: "Le nom affiché est trop long (40 caractères au plus).",
  closed: "Il n'est plus possible de donner un avis sur cette course.",
  already: "Vous avez déjà donné votre avis. Merci !",
  not_found: "Ce lien de suivi n'est pas valable.",
};

export async function reviewAction(token: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await submitReview(token, { rating: Number(field(form, "rating")), comment: field(form, "comment"), name: field(form, "name") });
  } catch (e) {
    if (e instanceof ReviewInputError) return { error: REVIEW_MESSAGES[e.reason] };
    throw e;
  }
  redirect(`/suivi/${encodeURIComponent(token)}`);
}
