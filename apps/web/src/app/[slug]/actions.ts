"use server";

import type { QuoteLine } from "@relais/shared";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { field, type FormState } from "@/lib/form-state";
import { estimatePublicRide, PublicBookingError, submitPublicRequest, type PublicBookingReason } from "@/lib/public-booking";
import { allowRouteEstimate, clientKey } from "@/lib/rate-limit";

const MESSAGES: Record<PublicBookingReason, string> = {
  not_found: "Ce chauffeur ne prend pas de réservation en ligne pour le moment.",
  pickup: "Choisissez une adresse de départ en France dans la liste.",
  dropoff: "Choisissez une adresse d'arrivée en France dans la liste.",
  pickupAt: "Choisissez une date et une heure au moins une heure à l'avance.",
  passengers: "Ce véhicule n'a pas assez de places pour ce nombre de passagers.",
  luggage: "Indiquez entre 0 et 10 bagages.",
  options: "Une option demandée n'est pas proposée par ce chauffeur.",
  clientName: "Indiquez votre nom.",
  phone: "Indiquez un numéro de téléphone valide, pour que le chauffeur puisse vous joindre.",
  email: "L'adresse e-mail n'est pas valide.",
  message: "Votre message est trop long (500 caractères au plus).",
  bot: "La demande n'a pas pu être envoyée. Patientez quelques secondes et réessayez.",
  too_many: "Vous avez déjà envoyé plusieurs demandes aujourd'hui. Le chauffeur vous recontacte.",
  form: "Indiquez le départ et l'arrivée.",
  unavailable: "Le chauffeur n'est pas disponible à cette date. Choisissez une autre date ou un autre chauffeur.",
};

export type EstimateState = { totalCents: number; lines: QuoteLine[]; routeSource: "google" | "estimation" } | { error: string };

export async function estimateAction(slug: string, ride: unknown): Promise<EstimateState> {
  if (!allowRouteEstimate(clientKey(await headers()))) return { error: "Trop de calculs en peu de temps. Réessayez dans quelques minutes." };
  try {
    const e = await estimatePublicRide(slug, ride);
    return { totalCents: e.totalCents, lines: e.lines, routeSource: e.routeSource };
  } catch (e) {
    if (e instanceof PublicBookingError) return { error: MESSAGES[e.reason] };
    throw e;
  }
}

export async function submitRequestAction(_prev: FormState, form: FormData): Promise<FormState> {
  const slug = field(form, "slug");
  let ride: Record<string, unknown>;
  try {
    ride = JSON.parse(field(form, "ride")) as Record<string, unknown>;
    if (!ride || typeof ride !== "object") throw new Error();
  } catch {
    return { error: MESSAGES.form };
  }
  let reference: string;
  let trackingToken: string | null;
  try {
    ({ reference, trackingToken } = await submitPublicRequest(slug, {
      ...(ride as object),
      clientName: field(form, "clientName"),
      phone: field(form, "phone"),
      email: field(form, "email"),
      message: field(form, "message"),
      website: field(form, "website"),
      startedAt: field(form, "startedAt"),
      partnerCode: field(form, "partnerCode"),
      channel: field(form, "channel"),
    } as Parameters<typeof submitPublicRequest>[1]));
  } catch (e) {
    if (e instanceof PublicBookingError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  const suivi = trackingToken ? `&suivi=${encodeURIComponent(trackingToken)}` : "";
  redirect(`/${encodeURIComponent(slug)}/merci?ref=${encodeURIComponent(reference)}${suivi}`);
}
