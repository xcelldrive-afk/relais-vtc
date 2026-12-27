"use server";

import { headers } from "next/headers";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field } from "@/lib/form-state";
import { createQuote, QuoteError } from "@/lib/quotes/quotes";

export type QuoteState = { url: string; expiresAt: string; company: string } | { error: string } | null;

/** Crée le lien du devis. Le lien n'est montré qu'ici, une fois : la base n'en garde que l'empreinte. */
export async function createQuoteAction(_prev: QuoteState, form: FormData): Promise<QuoteState> {
  const driverId = await driverIdOrRedirect();
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const origin = host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : undefined;
    const q = await createQuote(driverId, field(form, "bookingId"), origin);
    return { url: q.url, expiresAt: q.expiresAt.toISOString(), company: q.company };
  } catch (e) {
    if (e instanceof QuoteError) return { error: "Impossible d'envoyer un devis pour cette course (déjà confirmée, passée ou pas à toi)." };
    throw e;
  }
}
