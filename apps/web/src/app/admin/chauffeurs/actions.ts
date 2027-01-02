"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDriverStatus, setDriverSlug, setDriverStatus, SlugChangeError } from "@/lib/admin";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { field } from "@/lib/form-state";

export async function setDriverStatusAction(form: FormData): Promise<void> {
  const adminId = await adminIdOrNotFound();
  const status = field(form, "status");
  await setDriverStatus(adminId, field(form, "driverId"), status, field(form, "note"));
  // L'accueil, la région et le département affichent tout de suite le bon nombre de chauffeurs.
  for (const [page, type] of [["/", "page"], ["/chauffeurs/region/[region]", "page"], ["/chauffeurs/departement/[departement]", "page"]] as const) revalidatePath(page, type);
  const filtre = field(form, "filtre");
  const params = new URLSearchParams();
  if (isDriverStatus(filtre)) params.set("statut", filtre);
  params.set("fait", status);
  redirect(`/admin/chauffeurs?${params.toString()}`);
}

export async function setDriverSlugAction(form: FormData): Promise<void> {
  const adminId = await adminIdOrNotFound();
  const params = new URLSearchParams();
  const filtre = field(form, "filtre");
  if (isDriverStatus(filtre)) params.set("statut", filtre);
  try {
    await setDriverSlug(adminId, field(form, "driverId"), field(form, "slug"));
    params.set("fait", "lien");
  } catch (e) {
    if (!(e instanceof SlugChangeError)) throw e;
    params.set("erreur", e.reason);
  }
  redirect(`/admin/chauffeurs?${params.toString()}`);
}
