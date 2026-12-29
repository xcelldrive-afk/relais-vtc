"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { noteBookingVisit } from "@/lib/acquisition";
import { scheduleAlerts } from "@/lib/alerts";
import { field } from "@/lib/form-state";
import { orderOffer, OrderPriceChanged, placeOrder, type OrderOffer, type OrderQuote } from "@/lib/orders/orders";
import { PublicBookingError, type PublicBookingReason } from "@/lib/public-booking";
import { allowRouteEstimate, clientKey } from "@/lib/rate-limit";

const CLOSED: OrderOffer = { ok: false, reason: "closed" };
/** Le prix d'une course confirmée tout de suite. Au moindre doute, rien n'est proposé. */
export async function orderOfferAction(ride: unknown): Promise<OrderOffer> {
  if (!allowRouteEstimate(`course:${clientKey(await headers())}`)) return CLOSED;
  try { return await orderOffer(ride); } catch (e) {
    if (!(e instanceof PublicBookingError)) console.error("[course XCELL]", (e as Error).name);
    return CLOSED;
  }
}

const MESSAGES: Partial<Record<PublicBookingReason, string>> = {
  clientName: "Indiquez votre nom.", phone: "Indiquez un numéro de téléphone valide, pour que le chauffeur puisse vous joindre.", email: "L’adresse e-mail n’est pas valide.",
  message: "Votre message est trop long.", bot: "La réservation n’a pas pu être envoyée. Patientez quelques secondes et réessayez.",
  too_many: "Vous avez déjà réservé plusieurs courses aujourd’hui. Contactez-nous pour en ajouter une.", options: "Une option demandée n’est plus proposée.",
  pickupAt: "Ce départ est devenu trop proche pour une confirmation immédiate. Rien n’a été réservé : choisissez une autre heure ou un chauffeur dans la liste.",
  returnAt: "Le retour doit partir après la fin de l’aller.",
  unavailable: "Le prix de ce trajet n’a pas pu être vérifié. Rien n’a été réservé : réessayez dans un instant.",
  request_reused: "Ce formulaire a déjà servi pour une autre course. Rechargez la page.",
};
export type OrderState = { error?: string; quote?: OrderQuote } | null;

export async function placeOrderAction(_prev: OrderState, form: FormData): Promise<OrderState> {
  let ride: Record<string, unknown>;
  try { ride = JSON.parse(field(form, "ride")) as Record<string, unknown>; if (!ride || typeof ride !== "object") throw new Error(); } catch { return { error: "Rechargez la page avant de réessayer." }; }
  const travel = field(form, "travel").replace(/[^\p{L}\p{N} -]/gu, "").trim().slice(0, 20), note = field(form, "message"), home = field(form, "returnTravel").replace(/[^\p{L}\p{N} -]/gu, "").trim().slice(0, 20);
  let done: { reference: string; trackingToken: string };
  try {
    done = await placeOrder({ ...ride, ...Object.fromEntries(["requestId", "displayedTotal", "clientName", "phone", "email", "website", "startedAt"].map((k) => [k, field(form, k)])), message: [travel && `Vol ou train : ${travel}`, note].filter(Boolean).join("\n"), ...(typeof ride.returnAt === "string" ? { returnMessage: [home && `Vol ou train : ${home}`, note].filter(Boolean).join("\n") } : {}) });
  } catch (e) {
    if (e instanceof OrderPriceChanged) return { quote: e.quote, error: "Le prix a changé. Rien n’a été réservé : vérifiez le nouveau prix avant de confirmer." };
    if (e instanceof PublicBookingError) return { error: MESSAGES[e.reason] ?? "Vérifiez le trajet et réessayez." };
    throw e;
  }
  await noteBookingVisit(done.reference, field(form, "visitSource"), field(form, "visitPage")).catch(() => undefined);
  scheduleAlerts();
  redirect(`/suivi/${done.trackingToken}`);
}
