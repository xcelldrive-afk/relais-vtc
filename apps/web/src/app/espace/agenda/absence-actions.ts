"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { AbsenceInputError, addAbsence, removeAbsence, type AbsenceField } from "@/lib/drivers/absences";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<AbsenceField, string> = {
  start: "Choisis le premier jour de ton absence.",
  end: "Le dernier jour doit être après le premier, pas dans le passé, et l'absence ne peut pas dépasser 3 mois.",
  label: "Le motif est trop long (80 caractères au plus).",
};

export async function addAbsenceAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await addAbsence(driverId, { start: field(form, "start"), end: field(form, "end"), label: field(form, "label") });
  } catch (e) {
    if (e instanceof AbsenceInputError) return { error: MESSAGES[e.field] };
    throw e;
  }
  revalidatePath("/espace/agenda");
  return { info: "Absence enregistrée. Ta page de réservation refuse les demandes sur ces dates." };
}

export async function removeAbsenceAction(id: string): Promise<void> {
  const driverId = await driverIdOrRedirect();
  await removeAbsence(driverId, id);
  revalidatePath("/espace/agenda");
}
