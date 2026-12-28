"use server";

import { redirect } from "next/navigation";
import { scheduleAlerts } from "@/lib/alerts";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field } from "@/lib/form-state";
import { declineOrder, takeOrder } from "@/lib/orders/driver";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type TakeState = { error: string; busy?: true; gone?: true } | null;

export async function takeOrderAction(_prev: TakeState, form: FormData): Promise<TakeState> {
  const driverId = await driverIdOrRedirect(), id = field(form, "orderId");
  if (!UUID.test(id)) return { error: "Course introuvable.", gone: true };
  const r = await takeOrder(driverId, id, field(form, "force") === "oui");
  if ("refused" in r) {
    if (r.refused === "busy") return { busy: true, error: "Ton agenda n’est pas libre à cette heure, temps de route compris. Vérifie avant d’accepter." };
    if (r.refused === "not_verified") return { error: "Ta fiche doit être validée par XCELL pour prendre des courses.", gone: true };
    return { error: "Un autre chauffeur a pris cette course, ou elle n’est plus proposée.", gone: true };
  }
  scheduleAlerts();
  redirect(`/espace/courses/${r.bookingId}?acceptee=1`);
}

export async function declineOrderAction(form: FormData): Promise<void> {
  const driverId = await driverIdOrRedirect(), id = field(form, "orderId");
  if (UUID.test(id)) await declineOrder(driverId, id);
  scheduleAlerts();
  redirect("/espace/propositions");
}
