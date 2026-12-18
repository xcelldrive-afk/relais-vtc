"use server";

import { redirect } from "next/navigation";
import { createPlatformRide, PlatformRideError } from "@/lib/bookings/platform-ride";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import type { FormState } from "@/lib/form-state";

const FIELD_MESSAGES: Record<string, string> = {
  platform: "Choisis la plateforme.",
  platformRef: "Indique la référence de la réservation sur la plateforme.",
  pickup: "Choisis le départ dans les suggestions.",
  dropoff: "Choisis l'arrivée dans les suggestions.",
  pickupAt: "Cette heure est déjà passée.",
  passengers: "De 1 à 8 passagers.",
  luggage: "De 0 à 12 bagages.",
  passengerName: "Indique le nom du passager.",
  passengerPhone: "Numéro de téléphone du passager illisible.",
  amountCents: "Montant versé par la plateforme : de 1 € à 10 000 €.",
  notes: "Notes : 500 caractères au plus.",
};

export async function createPlatformRideAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  let payload: unknown;
  try {
    payload = JSON.parse(String(form.get("payload") ?? ""));
  } catch {
    return { error: "Vérifie le formulaire." };
  }
  let bookingId: string;
  try {
    ({ bookingId } = await createPlatformRide(driverId, payload));
  } catch (e) {
    if (e instanceof PlatformRideError) {
      if (e.field === "duplicate" && e.existingId) redirect(`/espace/courses/${e.existingId}?deja=1`);
      if (e.field === "duplicate") return { error: "Cette référence est déjà enregistrée pour cette plateforme." };
      return { error: FIELD_MESSAGES[e.field] ?? "Vérifie le formulaire." };
    }
    throw e;
  }
  redirect(`/espace/courses/${bookingId}?nouvelle=1`);
}
