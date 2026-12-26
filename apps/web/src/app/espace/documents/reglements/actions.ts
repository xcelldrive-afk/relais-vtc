"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { PAYMENT_METHODS, isPaymentMethod } from "@/lib/rides/payment-methods";
import { RidePaymentError, setRidePayment } from "@/lib/rides/payments";

export async function ridePaymentAction(bookingId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect(), choice = field(form, "method");
  if (!choice) return { error: "Choisis une réponse." };
  const method = choice === "attente" ? "" : choice;
  try {
    await setRidePayment(driverId, bookingId, method, field(form, "on"));
  } catch (e) {
    if (e instanceof RidePaymentError) return { error: e.reason === "invalid" ? "Vérifie la date : ni avant la réservation, ni dans le futur." : "Il n'y a rien à régler sur cette course." };
    throw e;
  }
  revalidatePath("/espace/documents/reglements");
  revalidatePath(`/espace/courses/${bookingId}`);
  return { info: isPaymentMethod(method) ? `Règlement noté : ${PAYMENT_METHODS[method].toLowerCase()}.` : "Noté : à encaisser." };
}
