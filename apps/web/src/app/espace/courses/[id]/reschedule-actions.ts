"use server";

import { revalidatePath } from "next/cache";
import { scheduleAlerts } from "@/lib/alerts";
import { RescheduleError, rescheduleBooking } from "@/lib/bookings/reschedule";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<RescheduleError["reason"], string> = {
  time: "Choisis une date et une heure à venir.",
  offer: "La course est proposée à des collègues : retire la proposition avant de changer l'heure.",
  started: "La course a démarré ou est close : l'heure ne change plus.",
  not_found: "Course introuvable.",
};

export async function rescheduleAction(bookingId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await rescheduleBooking(driverId, bookingId, field(form, "pickupAt"));
  } catch (e) {
    if (e instanceof RescheduleError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  scheduleAlerts();
  revalidatePath(`/espace/courses/${bookingId}`);
  return { info: "Nouvelle heure enregistrée. Préviens ton client avec « Confirmation » ci-dessous." };
}
