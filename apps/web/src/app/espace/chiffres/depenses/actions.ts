"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { addExpense, ExpenseInputError, removeExpense, stopExpense, type ExpenseField } from "@/lib/drivers/expenses";
import { field, type FormState } from "@/lib/form-state";

const PATH = "/espace/chiffres/depenses";
const MESSAGES: Record<ExpenseField, string> = {
  amount: "Indique un montant, par exemple 45,60.", date: "Choisis une date passée ou celle d'aujourd'hui.", category: "Choisis une catégorie.",
  note: "Note trop longue (120 caractères au plus).", form: "Recharge la page puis réessaie.",
};

export async function addExpenseAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await addExpense(driverId, { id: field(form, "id"), amount: field(form, "amount"), date: field(form, "date"), category: field(form, "category"), note: field(form, "note"), monthly: field(form, "monthly") === "oui" });
  } catch (e) {
    if (e instanceof ExpenseInputError) return { error: MESSAGES[e.field] };
    throw e;
  }
  revalidatePath(PATH);
  return { info: "Dépense ajoutée." };
}
export async function removeExpenseAction(id: string): Promise<void> {
  await removeExpense(await driverIdOrRedirect(), id);
  revalidatePath(PATH);
}
export async function stopExpenseAction(id: string): Promise<void> {
  await stopExpense(await driverIdOrRedirect(), id);
  revalidatePath(PATH);
}
