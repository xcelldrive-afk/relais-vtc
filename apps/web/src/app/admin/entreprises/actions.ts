"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { field, type FormState } from "@/lib/form-state";
import { hasFullApp } from "@/lib/pilot-config";

const path = "/admin/entreprises";
const uuid = z.uuid();
async function admin() {
  if (!hasFullApp(process.env)) notFound();
  return adminIdOrNotFound();
}
function failure(e: unknown): FormState {
  const code = (e as { code?: string })?.code;
  if (code === "P0002") return { error: "Entreprise ou référence de rattachement introuvable." };
  if (code === "23505") return { error: "Une entreprise utilise déjà ce nom." };
  if (code === "23514") return { error: "Ajoute un autre référent avant de retirer ou modifier le dernier." };
  return { error: "Modification non confirmée. Actualise la page avant de réessayer." };
}

export async function createBusinessOrg(_prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await admin();
  const name = field(form, "name");
  const reference = field(form, "reference");
  if (name.length < 2 || name.length > 100 || !uuid.safeParse(reference).success) return { error: "Vérifie le nom et la référence du référent." };
  try {
    await withUser(adminId, (sql) => [sql`SELECT app.admin_create_business_org(${name}, ${reference}::uuid)`]);
  } catch (e) { return failure(e); }
  revalidatePath(path);
  return { info: "Entreprise créée, référent rattaché. Aucun e-mail envoyé." };
}

export async function updateBusinessMember(_prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await admin();
  const org = field(form, "org");
  const reference = field(form, "reference");
  const role = field(form, "role");
  if (!uuid.safeParse(org).success || !uuid.safeParse(reference).success || !["manager","booker","revoke"].includes(role) ||
    field(form, "verify") !== "on") return { error: "Vérifie l’entreprise, la référence et l’accès à appliquer." };
  try {
    await withUser(adminId, (sql) => [
      sql`SELECT app.admin_set_business_member(${org}::uuid, ${reference}::uuid, ${role})`,
    ]);
  } catch (e) { return failure(e); }
  revalidatePath(path);
  return { info: "Accès mis à jour. Aucun e-mail envoyé." };
}

/** Accepte (société créée, ou personne rattachée à une société existante) ou refuse avec un motif. */
export async function decideRequest(user: string, version: string, _prev: FormState, form: FormData): Promise<FormState> {
  const adminId = await admin();
  const decision = field(form, "decision"), org = field(form, "org"), role = field(form, "role"), note = field(form, "note");
  const approve = decision === "approve";
  if (![user, version].every((v) => uuid.safeParse(v).success) || !["approve", "decline"].includes(decision) || (org && !uuid.safeParse(org).success)) return { error: "Demande invalide. Actualise la page." };
  if (approve && field(form, "verify") !== "on") return { error: "Confirme que tu as vérifié la société." };
  if (approve && org && !["manager", "booker"].includes(role)) return { error: "Choisis l’accès de cette personne." };
  if (!approve && (note.length < 3 || note.length > 300)) return { error: "Écris le motif du refus : la personne le lira." };
  try {
    await withUser(adminId, (sql) => [sql`SELECT app.admin_decide_business_request(${user}::uuid, ${version}::uuid, ${approve}, ${approve && org ? org : null}::uuid, ${approve && org ? role : null}, ${approve ? null : note})`]);
  } catch (e) {
    if ((e as { code?: string })?.code === "40001") return { error: "La demande a changé entre-temps. Actualise la page et relis-la." };
    return failure(e);
  }
  revalidatePath(path);
  revalidatePath("/admin");
  revalidatePath("/entreprises");
  return { info: approve ? "Accès ouvert." : "Demande refusée." };
}
