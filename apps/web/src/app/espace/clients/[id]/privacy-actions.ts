"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eraseClient } from "@/lib/client-privacy";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";

/** Droit à l'effacement : données personnelles du client effacées, factures gardées. */
export async function eraseClientAction(clientId: string, _prev: FormState, form: FormData): Promise<FormState> {
  if (field(form, "confirm") !== "oui") return { error: "Coche la case pour confirmer l'effacement." };
  const driverId = await driverIdOrRedirect();
  const r = await eraseClient(driverId, clientId);
  if (r === "upcoming") return { error: "Ce client a une course en cours ou à venir. Termine-la ou annule-la avant d'effacer ses données." };
  if (r === "not_found") return { error: "Ce client est introuvable." };
  revalidatePath("/espace/clients");
  redirect("/espace/clients?efface=1");
}
