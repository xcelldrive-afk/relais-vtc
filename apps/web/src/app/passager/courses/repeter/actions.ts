"use server";

import { headers } from "next/headers";
import { scheduleAlerts } from "@/lib/alerts";
import { getCurrentUser } from "@/lib/auth";
import { bookSeries, previewSeries, SeriesChanged, SeriesError, type SeriesReason, type SeriesRide } from "@/lib/bookings/passenger-series";
import { passengerIdentity } from "@/lib/passenger-identity";
import { isSeriesReceiptId } from "@/lib/bookings/passenger-series-receipt";
import { hasFullApp } from "@/lib/pilot-config";
import { allowRouteEstimate, clientKey } from "@/lib/rate-limit";

const MESSAGES: Record<SeriesReason, string> = {
  source: "Cette course ne peut plus être répétée. Retrouvez-la dans Mes réservations.", driver: "Ce chauffeur ne prend pas de réservation en ligne pour ce trajet en ce moment.",
  choice: "Choisissez au moins un jour, une heure et une durée.", route: "Le trajet n’a pas pu être calculé. Rien n’a été réservé : réessayez dans un instant.",
  changed: "Un prix ou une disponibilité a changé. Rien n’a été réservé : vérifiez la liste.", too_many: "Vous avez déjà répété trois trajets aujourd’hui. Revenez demain, ou contactez votre chauffeur.",
  reused: "Cette liste a déjà été envoyée. Vérifiez Mes réservations avant de recommencer.", none: "Gardez au moins une date.",
  overlap: "Une date est déjà réservée ou trop proche d’une autre course de votre compte. Vérifiez Mes réservations, puis recalculez la liste.",
};
const me = async () => (hasFullApp(process.env) ? passengerIdentity(await getCurrentUser()) : null);
export type SeriesResult = { rides?: SeriesRide[]; error?: string; href?: string; uncertain?: boolean; recalc?: boolean };

export async function previewSeriesAction(reference: string, choice: { days: number[]; weeks: number; time: string }): Promise<SeriesResult> {
  const user = await me();
  if (!user) return { error: "Reconnectez-vous pour répéter ce trajet." };
  if (!allowRouteEstimate(clientKey(await headers()))) return { error: "Trop de calculs en peu de temps. Réessayez dans quelques minutes." };
  try {
    const rides = await previewSeries(user.id, reference, choice);
    return rides.length ? { rides } : { error: "Aucune date avec ces choix. Ajoutez une semaine." };
  } catch (e) {
    if (e instanceof SeriesError) return { error: MESSAGES[e.reason] };
    console.error("[série]", (e as { code?: string }).code ?? (e as Error).name);
    return { error: "Les prix n’ont pas pu être calculés. Réessayez dans un instant." };
  }
}
export async function bookSeriesAction(reference: string, requestId: string, rides: { at: string; cents: number }[]): Promise<SeriesResult> {
  const user = await me();
  if (!user) return { error: "Reconnectez-vous pour répéter ce trajet. Rien n’a été réservé." };
  if (!isSeriesReceiptId(requestId)) return { error: MESSAGES.choice };
  let done: { count: number; confirmed: number };
  try { done = await bookSeries(user.id, { reference, requestId, rides }); } catch (e) {
    if (e instanceof SeriesChanged) return { rides: e.rides, error: MESSAGES.changed };
    if (e instanceof SeriesError) return { error: MESSAGES[e.reason],...(e.reason==="reused"?{uncertain:true}:e.reason==="overlap"?{recalc:true}:{}) };
    console.error("[série]", (e as { code?: string }).code ?? (e as Error).name);
    return { error: "Nous ne savons pas si l’envoi a abouti. Vérifiez Mes réservations ou réessayez exactement le même envoi.", uncertain:true };
  }
  if (!Number.isSafeInteger(done.count) || done.count < 1 || done.count > 12) return { error: "Nous ne savons pas si l’envoi a abouti. Vérifiez Mes réservations ou réessayez exactement le même envoi.", uncertain:true };
  // Un reçu confirmé ne doit jamais devenir une erreur à cause de la planification d’alertes.
  try { scheduleAlerts(); } catch (e) { console.error("[série] alerte", (e as {code?:string})?.code ?? (e as Error)?.name ?? "Error"); }
  return { href: `/passager/courses?serie=${encodeURIComponent(requestId)}` };
}
