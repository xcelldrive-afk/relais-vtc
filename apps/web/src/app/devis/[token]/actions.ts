"use server";

import { notFound, redirect } from "next/navigation";
import { scheduleAlerts } from "@/lib/alerts";
import { field } from "@/lib/form-state";
import { acceptQuote, QUOTE_TOKEN, QuoteError } from "@/lib/quotes/quotes";

/** Le client accepte le devis. Dans tous les cas utiles, retour sur la page du devis, qui affiche son état à jour. */
export async function acceptQuoteAction(form: FormData): Promise<void> {
  const token = field(form, "token");
  if (!QUOTE_TOKEN.test(token)) notFound();
  // Aller-retour ou groupe : prix affiché pour l’ensemble. Mal formé, rien n’est accepté.
  const group = field(form, "groupe"), shown = group || field(form, "allerRetour"), total = shown ? Number(shown) : undefined;
  if (total !== undefined && !Number.isSafeInteger(total)) redirect(`/devis/${token}`);
  try {
    await (total === undefined ? acceptQuote(token) : group ? acceptQuote(token, total, true) : acceptQuote(token, total));
    scheduleAlerts();
  } catch (e) {
    if (!(e instanceof QuoteError)) throw e;
    if (e.reason === "not_found") notFound();
    // Devis expiré ou révoqué : la page l'affiche.
  }
  redirect(`/devis/${token}`);
}
