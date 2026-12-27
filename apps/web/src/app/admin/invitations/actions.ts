"use server";

import { revalidatePath } from "next/cache";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { createInvite, INVITE_DAYS, revokeInvite } from "@/lib/driver-invites";
import { field, type FormState } from "@/lib/form-state";

export async function createInviteAction(_prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await adminIdOrNotFound();
  const label = field(form, "label"), maxUses = Number(field(form, "places")), days = Number(field(form, "jours"));
  if (label && (label.length < 2 || label.length > 60)) return { error: "Le nom du lien fait de 2 à 60 caractères." };
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100) return { error: "Indique de 1 à 100 places." };
  if (!(INVITE_DAYS as readonly number[]).includes(days)) return { error: "Choisis une durée." };
  await createInvite(adminId, { label, maxUses, days });
  revalidatePath("/admin/invitations");
  return { info: "Lien créé. Il est en haut de la liste." };
}

export async function revokeInviteAction(id: string, _prev: FormState): Promise<FormState> {
  const ok = await revokeInvite(await adminIdOrNotFound(), id);
  revalidatePath("/admin/invitations");
  return ok ? { info: "Lien coupé." } : { error: "Ce lien est déjà coupé." };
}
