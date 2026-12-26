"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { scheduleAlerts } from "@/lib/alerts";
import { field } from "@/lib/form-state";
import { allowRouteEstimate, clientKey } from "@/lib/rate-limit";
import { listAlternatives, switchDriver, SwitchError, type Alternative } from "@/lib/unanswered";

const TOO_LATE = "Votre chauffeur vient de répondre, ou le départ est trop proche. Actualisez la page.";

export type AlternativesState = { drivers: Alternative[] } | { error: string } | null;
export async function listAlternativesAction(token: string): Promise<AlternativesState> {
  if (!allowRouteEstimate(clientKey(await headers()))) return { error: "Trop de calculs en peu de temps. Réessayez dans quelques minutes." };
  try {
    return { drivers: await listAlternatives(token) };
  } catch (e) {
    if (e instanceof SwitchError) return { error: TOO_LATE };
    console.error("[changement]", (e as Error).name);
    return { error: "Les prix n'ont pas pu être calculés. Réessayez dans un instant." };
  }
}

export type SwitchState = { error: string; cents?: number } | null;
export async function switchDriverAction(token: string, _prev: SwitchState, form: FormData): Promise<SwitchState> {
  const slug = field(form, "slug"), cents = field(form, "cents");
  if (!slug || !/^\d{1,9}$/.test(cents)) return { error: "Choisissez un chauffeur." };
  if (!allowRouteEstimate(clientKey(await headers()))) return { error: "Trop d'essais en peu de temps. Réessayez dans quelques minutes." };
  let next: string;
  try {
    next = await switchDriver(token, slug, Number(cents));
  } catch (e) {
    if (!(e instanceof SwitchError)) throw e;
    if (e.reason === "price") return { error: "Le prix vient d'être recalculé. Vérifiez-le avant d'envoyer.", cents: e.cents };
    return { error: e.reason === "too_late" ? TOO_LATE : "Ce chauffeur n'est plus disponible pour ce trajet. Choisissez-en un autre." };
  }
  scheduleAlerts();
  redirect(`/suivi/${encodeURIComponent(next)}`);
}
