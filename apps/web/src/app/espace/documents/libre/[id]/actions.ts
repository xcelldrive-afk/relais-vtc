"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { FREE_MESSAGES } from "@/lib/documents/free-labels";
import { creditFreeInvoice, deleteFreeDraft, FreeDocumentError, issueFreeDocument, quoteToInvoice, setFreeInvoicePaid } from "@/lib/documents/free";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";

const page = (id: string) => `/espace/documents/libre/${id}`;

/** Une seule action par bouton ; après chacune, la fiche montre l'état réel. */
export async function documentAction(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const what = field(form, "action");
  let next = page(id);
  try {
    if (what === "issue") await issueFreeDocument(driverId, id);
    else if (what === "delete") { await deleteFreeDraft(driverId, id); next = "/espace/documents"; }
    else if (what === "invoice") next = page(await quoteToInvoice(driverId, id));
    else if (what === "credit") next = page(await creditFreeInvoice(driverId, id));
    else if (what === "paid") await setFreeInvoicePaid(driverId, id, field(form, "on"));
    else if (what === "unpaid") await setFreeInvoicePaid(driverId, id, null);
    else return { error: "Action inconnue." };
  } catch (e) {
    if (e instanceof FreeDocumentError) return { error: what === "paid" ? "Choisis la date du paiement, aujourd'hui au plus tard." : FREE_MESSAGES[e.reason] };
    throw e;
  }
  revalidatePath("/espace/documents");
  redirect(next);
}
