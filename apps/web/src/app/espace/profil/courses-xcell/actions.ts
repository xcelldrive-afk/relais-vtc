"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { saveXcellRides } from "@/lib/orders/driver";

export async function saveXcellRidesAction(_prev: FormState, form: FormData): Promise<FormState> {
  const on = field(form, "on") === "oui";
  await saveXcellRides(await driverIdOrRedirect(), on);
  revalidatePath("/espace/profil/courses-xcell");
  return { info: on ? "C’est enregistré. Tu reçois les courses près de chez toi." : "C’est enregistré. Tu ne reçois plus ces courses." };
}
