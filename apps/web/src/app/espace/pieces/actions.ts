"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { addDocument, DriverDocError, removeDocument, MAX_DOC_BYTES } from "@/lib/drivers/documents";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<DriverDocError["reason"], string> = {
  storage_off: "L'envoi de pièces n'est pas encore ouvert sur ce site.",
  kind: "Type de pièce inconnu.",
  type: "Ce fichier n'est ni un PDF ni une photo (JPEG ou PNG).",
  size: "Fichier trop lourd : 4 Mo au plus. Prends une photo moins lourde ou un PDF compressé.",
  expires: "Date de fin de validité : à venir, ou laisse vide si la pièce n'expire pas.",
  not_found: "Pièce introuvable, ou déjà validée.",
  upload_failed: "Envoi interrompu : aucune pièce enregistrée par cet essai. Actualise la liste avant de renvoyer.",
  upload_uncertain: "Envoi non confirmé. Actualise la liste des pièces avant de réessayer ; ne renvoie pas automatiquement le fichier.",
};

export async function addDocumentAction(kind: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0) return { error: "Choisis un fichier (PDF ou photo)." };
  if(file.size>MAX_DOC_BYTES)return {error:MESSAGES.size};
  try {
    await addDocument(driverId, { kind, expiresOn: field(form, "expiresOn"), bytes: new Uint8Array(await file.arrayBuffer()) });
  } catch (e) {
    if (e instanceof DriverDocError) return { error: MESSAGES[e.reason] };
    return {error:MESSAGES.upload_uncertain};
  }
  revalidatePath("/espace/pieces");
  return { info: "Pièce envoyée. XCELL la vérifie et tu es prévenu dans l'appli." };
}

export async function removeDocumentAction(docId: string): Promise<void> {
  const driverId = await driverIdOrRedirect();
  try {
    await removeDocument(driverId, docId);
  } catch (e) {
    if (!(e instanceof DriverDocError)) throw e;
  }
  revalidatePath("/espace/pieces");
}
