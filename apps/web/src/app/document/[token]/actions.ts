"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { FREE_MESSAGES } from "@/lib/documents/free-labels";
import { acceptFreeQuote, FreeDocumentError } from "@/lib/documents/free";
import { field, type FormState } from "@/lib/form-state";
import { allowPublicDocument, clientKey } from "@/lib/rate-limit";

export async function acceptFreeQuoteAction(token: string, _prev: FormState, form: FormData): Promise<FormState> {
  if (!allowPublicDocument(clientKey(await headers()))) return { error: "Trop d'essais en peu de temps. Réessayez dans quelques minutes." };
  try {
    await acceptFreeQuote(token, field(form, "name"));
  } catch (e) {
    if (e instanceof FreeDocumentError) return { error: e.reason === "not_found" ? "Ce devis est introuvable." : FREE_MESSAGES[e.reason] };
    throw e;
  }
  redirect(`/document/${token}`);
}
