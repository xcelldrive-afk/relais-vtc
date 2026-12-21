"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { field, type FormState } from "@/lib/form-state";
import { isDriverPilot } from "@/lib/pilot-config";

const path = "/admin/entreprises";
const uuid = z.uuid();
async function admin() {
  if (!isDriverPilot(process.env)) notFound();
  return adminIdOrNotFound();
}
function failure(e: unknown): FormState {
  const code = (e as { code?: string })?.code;
  if (code === "P0002") return { error: "Entreprise ou référence de rattachement introuvable." };
  if (code === "23505") return { error: "Une entreprise utilise déjà ce nom dans le pilote." };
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
