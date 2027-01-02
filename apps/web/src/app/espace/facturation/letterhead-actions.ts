"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { LetterheadError, saveLetterhead, saveLogo, type LetterheadField } from "@/lib/documents/letterhead";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<LetterheadField | "logo", string> = {
  legalForm: "Choisis la forme juridique de ta société.",
  ownerName: "Indique ton prénom et ton nom : ils sont obligatoires sur les factures d'un entrepreneur individuel.",
  capital: "Indique le capital social de ta société, comme sur ton Kbis.",
  rcs: "RCS ou RNE : entre 3 et 80 caractères.",
  phone: "Téléphone : entre 6 et 30 caractères.",
  email: "Cette adresse e-mail n'est pas valide.",
  website: "Site internet : entre 4 et 120 caractères.",
  iban: "Cet IBAN n'est pas valide : vérifie chaque caractère sur ton RIB.",
  footer: "Ligne en bas de page : 300 caractères au plus.",
  logo: "Ce logo n'est pas lisible ou reste trop lourd. Essaie une image PNG ou JPEG plus petite.",
};
const FIELDS: LetterheadField[] = ["legalForm", "ownerName", "capital", "rcs", "phone", "email", "website", "iban", "footer"];

async function saved(run: () => Promise<void>, info: string): Promise<FormState> {
  try {
    await run();
  } catch (e) {
    if (e instanceof LetterheadError) return { error: MESSAGES[e.field] };
    throw e;
  }
  revalidatePath("/espace/facturation");
  return { info };
}

export async function saveLetterheadAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  return saved(() => saveLetterhead(driverId, Object.fromEntries(FIELDS.map((k) => [k, field(form, k)]))), "En-tête enregistré. Il figure sur tes prochains devis et factures.");
}

export async function saveLogoAction(form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const file = form.get("logo");
  if (!(file instanceof Blob) || file.size === 0) return { error: "Choisis une image." };
  if (file.size > 1_000_000) return { error: MESSAGES.logo };
  return saved(async () => saveLogo(driverId, new Uint8Array(await file.arrayBuffer())), "Logo enregistré.");
}

export async function removeLogoAction(): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  return saved(() => saveLogo(driverId, null), "Logo retiré.");
}
