"use server";

import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { WithdrawError, withdrawRide } from "@/lib/sharing/reliability";

const MESSAGES: Record<WithdrawError["reason"], string> = {
  closed: "Tu es parti ou l'heure est passée : appelle directement le chauffeur qui t'a confié la course.",
  reason: "Motif : 200 caractères au plus.",
  not_found: "Course introuvable.",
};

/** Le collègue rend une course qu'il a prise (avant de partir). */
export async function withdrawAction(bookingId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  if (field(form, "confirm") !== "oui") return { error: "Coche la case pour confirmer." };
  let late: boolean;
  try {
    ({ late } = await withdrawRide(driverId, bookingId, field(form, "reason")));
  } catch (e) {
    if (e instanceof WithdrawError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  redirect(`/espace/courses?rendue=${late ? "tardive" : "1"}`);
}
