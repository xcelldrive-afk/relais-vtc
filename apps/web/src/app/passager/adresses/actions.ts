"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { field, type FormState } from "@/lib/form-state";
import { passengerIdentity } from "@/lib/passenger-identity";
import { hasFullApp } from "@/lib/pilot-config";
import { removePlace, SavedPlaceError, savePlace, type SavedField } from "@/lib/saved-places-server";

const PATH = "/passager/adresses";
const MESSAGES: Record<SavedField, string> = {
  name: "Donnez un nom simple, par exemple « Maman » ou « École ».", place: "Choisissez l’adresse dans la liste proposée.",
  double: "Vous avez déjà une adresse à ce nom.", limit: "20 adresses au plus. Retirez-en une avant d’en ajouter.", form: "Rechargez la page puis réessayez.",
};
const identity = async () => (hasFullApp(process.env) ? passengerIdentity(await getCurrentUser()) : null);

export async function savePlaceAction(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await identity();
  if (!me) return { error: "Reconnectez-vous pour enregistrer une adresse." };
  let place: unknown = null;
  try { place = JSON.parse(field(form, "place")); } catch { /* traité comme une adresse absente */ }
  try {
    await savePlace(me.id, { kind: field(form, "kind"), name: field(form, "name"), place });
  } catch (e) {
    if (e instanceof SavedPlaceError) return { error: MESSAGES[e.field] };
    console.error("[adresses]", (e as { code?: string }).code ?? (e as Error).name);
    return { error: "Adresse non enregistrée. Réessayez dans un instant." };
  }
  revalidatePath(PATH);
  return { info: "Adresse enregistrée." };
}
export async function removePlaceAction(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await identity();
  if (!me) return { error: "Reconnectez-vous pour retirer une adresse." };
  try { await removePlace(me.id, field(form, "id")); } catch { return { error: "Adresse non retirée. Réessayez dans un instant." }; }
  revalidatePath(PATH);
  return { info: "Adresse retirée." };
}
