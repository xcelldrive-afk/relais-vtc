"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import type { FormState } from "@/lib/form-state";
import { addVehiclePhoto, removeVehiclePhoto, setMainPhoto, VehiclePhotoError } from "@/lib/vehicles/photos";

const MESSAGES: Record<VehiclePhotoError["reason"], string> = {
  storage_off: "L'envoi de photos n'est pas encore ouvert sur ce site.",
  type: "Ce fichier n'est pas une photo lisible (JPEG, PNG ou WebP).",
  size: "Photo trop lourde : 4 Mo au plus.",
  no_vehicle: "Renseigne d'abord ton véhicule (marque et modèle) plus haut, puis enregistre.",
  too_many: "6 photos au plus : retires-en une avant d'en ajouter.",
  not_found: "Photo introuvable.",
};

function done(info: string): FormState {
  revalidatePath("/espace/facturation");
  revalidatePath("/espace/profil/vehicules");
  return { info };
}

export async function addPhotoAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const file = form.get("photo");
  if (!(file instanceof Blob) || file.size === 0) return { error: "Choisis une photo." };
  try {
    await addVehiclePhoto(driverId, new Uint8Array(await file.arrayBuffer()));
  } catch (e) {
    if (e instanceof VehiclePhotoError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  return done("Photo ajoutée.");
}

export async function removePhotoAction(key: string): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await removeVehiclePhoto(driverId, key);
  } catch (e) {
    if (e instanceof VehiclePhotoError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  return done("Photo retirée.");
}

export async function setMainPhotoAction(key: string): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  try {
    await setMainPhoto(driverId, key);
  } catch (e) {
    if (e instanceof VehiclePhotoError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  return done("Photo principale choisie.");
}
