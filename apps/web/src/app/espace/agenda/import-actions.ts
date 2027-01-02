"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { CalendarImportError, linkCalendar, setCalendarBlock, unlinkCalendar } from "@/lib/calendar/import";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<CalendarImportError["reason"], string> = {
  address: "Ce n'est pas une adresse iCal. Suis les étapes ci-dessous : l'adresse se termine par « .ics » chez Google et Outlook.",
  unreadable: "Agenda illisible à cette adresse. Vérifie que tu l'as copiée en entier, puis réessaie.",
  unavailable: "Le lien avec ton agenda n'est pas disponible pour l'instant.",
};

export async function linkCalendarAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    const n = await linkCalendar(driverId, field(form, "address"));
    revalidatePath("/espace/agenda");
    return { info: n === 0 ? "Agenda relié. Aucun rendez-vous à venir pour l'instant." : `Agenda relié. ${n} créneau${n > 1 ? "x" : ""} occupé${n > 1 ? "s" : ""} dans les deux prochains mois.` };
  } catch (e) {
    if (e instanceof CalendarImportError) return { error: MESSAGES[e.reason] };
    throw e;
  }
}
export async function unlinkCalendarAction(): Promise<void> {
  await unlinkCalendar(await driverIdOrRedirect());
  revalidatePath("/espace/agenda");
}
export async function setCalendarBlockAction(form: FormData): Promise<void> {
  await setCalendarBlock(await driverIdOrRedirect(), field(form, "on") === "oui");
  revalidatePath("/espace/agenda");
}
