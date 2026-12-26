"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { addExpense, ExpenseInputError, removeExpense, stopExpense, type ExpenseField } from "@/lib/drivers/expenses";
import { attachReceipt, ReceiptError, removeReceipt } from "@/lib/drivers/receipts";
import { field, type FormState } from "@/lib/form-state";

const PATH = "/espace/chiffres/depenses";
const MESSAGES: Record<ExpenseField, string> = {
  amount: "Indique un montant, par exemple 45,60.", date: "Choisis une date passée ou celle d'aujourd'hui.", category: "Choisis une catégorie.",
  note: "Note trop longue (120 caractères au plus).", form: "Recharge la page puis réessaie.",
};

const RECEIPT_MESSAGES: Record<ReceiptError["reason"], string> = {
  image: "Photo illisible ou trop lourde. Reprends-la.", not_found: "Cette dépense n'existe plus.", limit: "Tu as atteint 2 000 tickets. Télécharge les anciens mois puis retire-les.",
};

async function saveReceipt(driverId: string, id: string, file: FormDataEntryValue | null): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return RECEIPT_MESSAGES.image;
  try {
    await attachReceipt(driverId, id, new Uint8Array(await file.arrayBuffer()));
    return null;
  } catch (e) {
    if (e instanceof ReceiptError) return RECEIPT_MESSAGES[e.reason];
    // La dépense est déjà notée : une panne sur la photo ne doit pas la faire croire perdue.
    console.error("[tickets]", (e as { code?: string }).code ?? (e as Error).name);
    return "La photo n'est pas partie. Réessaie depuis la dépense.";
  }
}

export async function addExpenseAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await addExpense(driverId, { id: field(form, "id"), amount: field(form, "amount"), date: field(form, "date"), category: field(form, "category"), note: field(form, "note"), monthly: field(form, "monthly") === "oui" });
  } catch (e) {
    if (e instanceof ExpenseInputError) return { error: MESSAGES[e.field] };
    throw e;
  }
  const failed = form.has("ticket") ? await saveReceipt(driverId, field(form, "id"), form.get("ticket")) : null;
  revalidatePath(PATH);
  return { info: failed ? `Dépense ajoutée, sans son ticket. ${failed}` : "Dépense ajoutée." };
}
export async function attachReceiptAction(id: string, form: FormData): Promise<FormState> {
  const error = await saveReceipt(await driverIdOrRedirect(), id, form.get("ticket"));
  revalidatePath(PATH);
  return error ? { error } : { info: "Ticket enregistré." };
}
export async function removeReceiptAction(id: string): Promise<void> {
  await removeReceipt(await driverIdOrRedirect(), id);
  revalidatePath(PATH);
}
export async function removeExpenseAction(id: string): Promise<void> {
  await removeExpense(await driverIdOrRedirect(), id);
  revalidatePath(PATH);
}
export async function stopExpenseAction(id: string): Promise<void> {
  await stopExpense(await driverIdOrRedirect(), id);
  revalidatePath(PATH);
}
