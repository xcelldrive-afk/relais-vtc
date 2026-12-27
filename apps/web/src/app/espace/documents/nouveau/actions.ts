"use server";

import { redirect } from "next/navigation";
import type { FreeLine } from "@relais/shared";
import { FREE_MESSAGES } from "@/lib/documents/free-labels";
import { FreeDocumentError, saveFreeDocument, type FreeInput } from "@/lib/documents/free";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";

// Une saisie illisible arrive en null : elle doit être refusée, jamais lue comme 0.
const num = (v: unknown) => (typeof v === "number" ? v : NaN);
/** Lignes envoyées par l'éditeur ; leur contenu est contrôlé par parseFree, puis par la base. */
function readLines(raw: string): FreeLine[] {
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v.slice(0, 31).map((l) => { const o = (l ?? {}) as Record<string, unknown>; return { label: String(o.label ?? ""), qty: num(o.qty), unit: num(o.unit), vat: num(o.vat) }; });
  } catch {
    return [];
  }
}

export async function saveFreeAction(id: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const input: FreeInput = {
    kind: field(form, "kind") === "facture" ? "facture" : "devis", clientId: field(form, "clientId"), bookingId: field(form, "bookingId"),
    clientName: field(form, "clientName"), clientAddress: field(form, "clientAddress"), clientPro: field(form, "clientPro") === "1", clientSiret: field(form, "clientSiret"), clientVat: field(form, "clientVat"),
    orderRef: field(form, "orderRef"), serviceOn: field(form, "serviceOn"), lines: readLines(field(form, "lines")),
    validDays: Number(field(form, "validDays") || 30), dueDays: Number(field(form, "dueDays") || 0), note: field(form, "note"),
  };
  let saved: string;
  try {
    saved = await saveFreeDocument(driverId, id, input);
  } catch (e) {
    if (e instanceof FreeDocumentError) return { error: FREE_MESSAGES[e.reason] };
    throw e;
  }
  redirect(`/espace/documents/libre/${saved}`);
}
