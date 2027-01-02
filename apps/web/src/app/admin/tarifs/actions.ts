"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { field, type FormState } from "@/lib/form-state";
import { deleteZone, isZone, OrderAdminError, readZoneForm, saveSettings, saveZone } from "@/lib/orders/admin";

/** Les pages gardées en mémoire disent si l'on peut réserver : elles se refont au changement. */
function refresh() {
  revalidatePath("/admin/tarifs");
  for (const page of ["/", "/chauffeurs/region/[region]", "/chauffeurs/departement/[departement]"]) revalidatePath(page, "page");
}

export async function saveZoneAction(_prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await adminIdOrNotFound(), z = readZoneForm((n) => field(form, n));
  if (typeof z === "string") return { error: z };
  try { await saveZone(adminId, z); } catch (e) { if (e instanceof OrderAdminError) return { error: e.message }; throw e; }
  refresh();
  redirect("/admin/tarifs?enregistre=1");
}
export async function deleteZoneAction(form: FormData): Promise<void> {
  const adminId = await adminIdOrNotFound(), zone = field(form, "zone");
  if (isZone(zone)) await deleteZone(adminId, zone);
  refresh();
  redirect("/admin/tarifs");
}
export async function saveSettingsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await adminIdOrNotFound(), n = (k: string) => Number(field(form, k)), open = field(form, "open") === "oui";
  const s = { open, near_h: n("near"), far_h: n("far"), radius_km: n("radius") };
  if (![s.near_h, s.far_h, s.radius_km].every(Number.isInteger)) return { error: "Choisis une valeur dans chaque liste." };
  try { await saveSettings(adminId, s); } catch (e) { if (e instanceof OrderAdminError) return { error: e.message }; throw e; }
  refresh();
  return { info: open ? "Service ouvert : les clients peuvent réserver avec une confirmation immédiate." : "Service fermé : plus aucune nouvelle course n’est confirmée." };
}
