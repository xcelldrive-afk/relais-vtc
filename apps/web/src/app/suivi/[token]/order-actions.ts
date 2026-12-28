"use server";

import { revalidatePath } from "next/cache";
import { scheduleAlerts } from "@/lib/alerts";
import { field, type FormState } from "@/lib/form-state";
import { cancelPublicOrder } from "@/lib/orders/orders";

export async function cancelOrderAction(token: string, _prev: FormState, form: FormData): Promise<FormState> {
  if (field(form, "confirm") !== "oui") return { error: "Cochez la case pour confirmer l’annulation." };
  const done = await cancelPublicOrder(token);
  revalidatePath(`/suivi/${encodeURIComponent(token)}`);
  if (!done) return { error: "L’annulation en ligne n’est plus possible ici. Actualisez la page, ou appelez votre chauffeur s’il est désigné." };
  scheduleAlerts();
  return null;
}
