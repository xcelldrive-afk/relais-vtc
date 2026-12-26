"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { saveShowcase } from "@/lib/drivers/showcase";
import { INTRO_MAX, INTRO_MIN, IntroError, submitIntro } from "@/lib/drivers/intro";
import { field, type FormState } from "@/lib/form-state";

export async function saveShowcaseAction(_previous: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await saveShowcase(driverId, form.getAll("facts"));
  } catch {
    return { error: "Impossible d'enregistrer. Réessaie dans un instant." };
  }
  revalidatePath("/espace/profil/fiche");
  return { info: "C'est enregistré. Ta page est à jour." };
}

export async function submitIntroAction(_previous: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  let done: Awaited<ReturnType<typeof submitIntro>>;
  try {
    done = await submitIntro(driverId, field(form, "intro"));
  } catch (e) {
    if (e instanceof IntroError) return { error: e.reason === "contact" ? "Retire le téléphone, l'e-mail ou l'adresse de site : les clients te contactent après leur réservation." : `Écris entre ${INTRO_MIN} et ${INTRO_MAX} caractères.` };
    return { error: "Impossible d'envoyer. Réessaie dans un instant." };
  }
  revalidatePath("/espace/profil/fiche");
  return { info: done === "removed" ? "Ta présentation est retirée." : done === "sent" ? "C'est envoyé. Relais VTC relit ton texte avant de le publier." : "Ce texte est déjà en ligne." };
}
