"use server";

import { OPTION_LABELS, OptionUnavailableError, parisLocalToUtc, type OptionKind, type QuoteLine } from "@relais/shared";
import { redirect } from "next/navigation";
import { BookingInputError } from "@/lib/bookings/create-booking";
import { createSeries } from "@/lib/bookings/series";
import { NoTariffError, priceRide } from "@/lib/bookings/price";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import type { FormState } from "@/lib/form-state";
import { inFrance, type Point } from "@/lib/route";

export type Estimate =
  | { totalCents: number; lines: QuoteLine[]; distanceM: number; durationS: number; routeSource: string }
  | { error: string };

const NO_TARIFF = "Renseigne d'abord tes tarifs.";

export async function estimateAction(input: { from: Point; to: Point; pickupAt: string; options: Partial<Record<OptionKind, number>> }): Promise<Estimate> {
  const driverId = await driverIdOrRedirect();
  if (!inFrance(input.from) || !inFrance(input.to)) return { error: "Adresse hors de France." };
  try {
    const { route, quote } = await priceRide(driverId, { ...input, pickupAt: parisLocalToUtc(String(input.pickupAt)) });
    return { totalCents: quote.totalCents, lines: quote.lines, distanceM: route.distanceM, durationS: route.durationS, routeSource: route.source };
  } catch (e) {
    if (e instanceof NoTariffError) return { error: NO_TARIFF };
    if (e instanceof OptionUnavailableError) return { error: `Tu ne proposes pas : ${OPTION_LABELS[e.option]}.` };
    throw e;
  }
}

const FIELD_MESSAGES: Record<string, string> = {
  pickupAt: "Cette heure est déjà passée.",
  pickup: "Choisis le départ dans les suggestions.",
  dropoff: "Choisis l'arrivée dans les suggestions.",
  client: "Choisis un client de ton fichier ou indique son nom.",
  clientPhone: "Numéro de téléphone du client illisible.",
  options: "Une option choisie n'est pas dans tes tarifs.",
  passengers: "De 1 à 8 passagers.",
  luggage: "De 0 à 12 bagages.",
  notes: "Notes : 500 caractères au plus.",
  partner: "Ce partenaire est désactivé ou n'est pas à toi.",
  repeatWeeks: "Répétition : de 0 à 11 semaines de plus.",
};

export async function createBookingAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  let payload: unknown;
  try {
    payload = JSON.parse(String(form.get("payload") ?? ""));
  } catch {
    return { error: "Vérifie le formulaire." };
  }
  let bookingId: string;
  let count: number;
  try {
    ({ first: bookingId, count } = await createSeries(driverId, payload));
  } catch (e) {
    if (e instanceof BookingInputError) return { error: FIELD_MESSAGES[e.field] ?? "Vérifie le formulaire." };
    if (e instanceof NoTariffError) return { error: NO_TARIFF };
    throw e;
  }
  redirect(`/espace/courses/${bookingId}?nouvelle=1${count > 1 ? `&serie=${count}` : ""}`);
}
