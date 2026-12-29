"use server";

import { OPTION_LABELS, OptionUnavailableError, parisLocalToUtc, type OptionKind, type QuoteLine } from "@relais/shared";
import { redirect } from "next/navigation";
import { BookingInputError } from "@/lib/bookings/create-booking";
import { createSeries } from "@/lib/bookings/series";
import { NoTariffError, priceRide } from "@/lib/bookings/price";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { groupPrice, MAX_VEHICLES } from "@/lib/bookings/group-split";
import { bothLegs } from "@/lib/round-trip-legs";
import type { FormState } from "@/lib/form-state";
import { inFrance, type Point } from "@/lib/route";

export type Estimate =
  | { totalCents: number; lines: QuoteLine[]; distanceM: number; durationS: number; routeSource: string }
  | { error: string };

const RETURN_EARLY = "Le retour doit partir après la fin de l’aller.";
const NO_TARIFF = "Renseigne d'abord tes tarifs.";

export async function estimateAction(input: { from: Point; to: Point; pickupAt: string; returnAt?: string; vehicles?: number; options: Partial<Record<OptionKind, number>> }): Promise<Estimate> {
  const driverId = await driverIdOrRedirect(), { vehicles = 1 } = input;
  if (!Number.isInteger(vehicles) || vehicles < 1 || vehicles > MAX_VEHICLES) return { error: "Un groupe compte de 2 à 10 véhicules." };
  // Plusieurs véhicules : les options ne sont comptées qu’une fois, comme à l’enregistrement.
  const priced = async (ride: Parameters<typeof priceRide>[1]) => {
    const one = await priceRide(driverId, ride);
    if (vehicles === 1) return one;
    const plain = Object.keys(ride.options).length ? (await priceRide(driverId, { ...ride, options: {} })).quote.totalCents : one.quote.totalCents;
    return { route: one.route, quote: groupPrice(one.quote, plain, vehicles) };
  };
  if (!inFrance(input.from) || !inFrance(input.to)) return { error: "Adresse hors de France." };
  try {
    const { route, quote } = await priced({ from: input.from, to: input.to, pickupAt: parisLocalToUtc(String(input.pickupAt)), options: input.options });
    if (input.returnAt !== undefined) {
      const leaves = parisLocalToUtc(String(input.pickupAt)), comes = parisLocalToUtc(String(input.returnAt));
      if (!leaves || !comes || comes.getTime() < leaves.getTime() + route.durationS * 1000) return { error: RETURN_EARLY };
      const back = await priced({ from: input.to, to: input.from, pickupAt: comes, options: input.options });
      return { ...bothLegs(quote, back.quote), distanceM: route.distanceM + back.route.distanceM, durationS: route.durationS + back.route.durationS, routeSource: route.source === "estimation" ? route.source : back.route.source };
    }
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
  notes: "Notes trop longues : 500 caractères au plus, 450 pour un groupe.",
  partner: "Ce partenaire est désactivé ou n'est pas à toi.",
  returnAt: RETURN_EARLY,
  "group.people": "Groupe : de 2 à 80 personnes.",
  "group.vehicles": "Il faut assez de véhicules pour tout le monde, 10 au plus.",
  "group.luggage": "Trop de bagages : 12 au plus par véhicule.",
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
  let count: number, legs: 1 | 2, vehicles: number | undefined;
  try {
    ({ first: bookingId, count, legs, vehicles } = await createSeries(driverId, payload));
  } catch (e) {
    if (e instanceof BookingInputError) return { error: FIELD_MESSAGES[e.field] ?? "Vérifie le formulaire." };
    if (e instanceof NoTariffError) return { error: NO_TARIFF };
    throw e;
  }
  redirect(`/espace/courses/${bookingId}?nouvelle=1${count > 1 ? `&serie=${count}` : ""}${vehicles ? "&groupe=1" : legs === 2 ? "&retour=1" : ""}`);
}
