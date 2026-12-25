"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { schedulePush } from "@/lib/push";
import { DelayError, reportDelay, type DelayReason } from "@/lib/rides/delay";

const MESSAGES: Record<DelayReason, string> = {
  time: "Indique une arrivée à venir, après l'heure prévue et 6 h plus tard au maximum. Tu ne peux pas raccourcir un retard déjà annoncé.",
  limit: "Trop d'annonces de retard pour cette course.",
  not_found: "Course introuvable.",
  closed: "La course est terminée, annulée ou le client est déjà à bord.",
};

export async function reportDelayAction(bookingId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await reportDelay(driverId, bookingId, field(form, "until"));
  } catch (e) {
    if (e instanceof DelayError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  schedulePush();
  revalidatePath(`/espace/courses/${bookingId}`);
  return { info: "Retard enregistré. L'attente repart de cette heure." };
}
