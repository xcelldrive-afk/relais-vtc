"use server";

import type { RouteSource } from "@/lib/route";
import { scheduleAlerts } from "@/lib/alerts";
import { MAX_ARRIVALS } from "@/lib/arrivals";
import { getPortalPartner } from "@/lib/partner-portal";
import { estimatePublicRide, PublicBookingError, PublicQuoteChanged, submitPublicRequest, type PublicBookingReason, type PublicContactInput, type PublicRideInput } from "@/lib/public-booking";
import { createLimiter } from "@/lib/rate-limit";

const MESSAGES: Partial<Record<PublicBookingReason, string>> = {
  not_found: "Ce chauffeur ne prend pas de réservation en ligne pour le moment.", pickup: "Départ hors de France.", dropoff: "Arrivée hors de France.", pickupAt: "Moins d’une heure à l’avance, ou date passée.",
  passengers: "Trop de passagers pour ce véhicule.", phone: "Téléphone illisible.", email: "E-mail illisible.", clientName: "Nom manquant.", unavailable: "Chauffeur absent à cette date.",
  too_many: "Cinq demandes au plus par jour avec le même téléphone.", request_reused: "Déjà envoyée avec d’autres informations.",
};
const said = (e: PublicBookingError) => MESSAGES[e.reason] ?? "Demande refusée. Vérifiez cette ligne.";
/** Par lien partenaire : quelques calculs de tableau, et deux envois complets par 10 minutes. */
const allowQuotes = createLimiter({ max: 8, windowMs: 600_000 }), allowBookings = createLimiter({ max: MAX_ARRIVALS * 2 + 10, windowMs: 600_000 });
const CLOSED = "Ce lien n’est plus valable. Demandez-en un nouveau à votre chauffeur.";

export type RowQuote = { totalCents: number; routeSource: RouteSource; instant: boolean } | { error: string };
export async function quoteArrivalsAction(token: string, rides: PublicRideInput[]): Promise<{ quotes: RowQuote[] } | { error: string }> {
  const p = await getPortalPartner(token);
  if (!p) return { error: CLOSED };
  if (!Array.isArray(rides) || rides.length === 0 || rides.length > MAX_ARRIVALS) return { error: `Entre 1 et ${MAX_ARRIVALS} arrivées.` };
  if (!allowQuotes(token)) return { error: "Trop de calculs en peu de temps. Réessayez dans quelques minutes." };
  const quotes: RowQuote[] = Array(rides.length);
  let next = 0;
  // Quatre à la fois : le service d'itinéraires n'est pas inondé.
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < rides.length) {
      const i = next++;
      try { const e = await estimatePublicRide(p.slug, rides[i]); quotes[i] = { totalCents: e.totalCents, routeSource: e.routeSource, instant: e.instant === true }; }
      catch (e) { if (!(e instanceof PublicBookingError)) console.error("[arrivées] calcul", (e as Error).name); quotes[i] = { error: e instanceof PublicBookingError ? said(e) : "Prix indisponible. Réessayez." }; }
    }
  }));
  return { quotes };
}

export type RowResult = { reference: string; tracking: string | null } | { error: string; retry?: true } | { totalCents: number; routeSource: RouteSource };
/** Une arrivée à la fois, avec son identifiant : un nouvel essai retrouve la même course au lieu d'en créer une deuxième. */
export async function bookArrivalAction(token: string, input: PublicRideInput & Pick<PublicContactInput, "clientName" | "phone" | "email" | "message" | "requestId" | "displayedQuote" | "startedAt">): Promise<RowResult> {
  const p = await getPortalPartner(token);
  if (!p) return { error: CLOSED };
  if (!input || typeof input !== "object" || !input.requestId) return { error: "Demande refusée. Vérifiez cette ligne." };
  if (!allowBookings(token)) return { error: "Trop d’envois en peu de temps. Réessayez dans quelques minutes.", retry: true };
  try {
    const r = await submitPublicRequest(p.slug, { ...input, website: "", channel: "page", partnerCode: p.code });
    scheduleAlerts();
    return { reference: r.reference, tracking: r.trackingToken };
  } catch (e) {
    if (e instanceof PublicQuoteChanged) return { totalCents: e.quote.totalCents, routeSource: e.quote.routeSource };
    if (e instanceof PublicBookingError) return e.reason === "bot" ? { error: "Patientez quelques secondes, puis renvoyez.", retry: true } : { error: said(e) };
    console.error("[arrivées] envoi", (e as Error).name);
    return { error: "Envoi interrompu. Réessayez : la course ne sera pas créée deux fois.", retry: true };
  }
}
