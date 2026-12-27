"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { field, type FormState } from "@/lib/form-state";
import { hasFullApp } from "@/lib/pilot-config";

const uuid = z.uuid();
async function verifiedUserId() {
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?espace=entreprise");
  return user.emailVerified ? user.id : null;
}

function failure(e: unknown): FormState {
  const code = (e as { code?: string })?.code;
  if (code === "42501") return { error: "Seul un référent de cette entreprise peut modifier ses centres." };
  if (code === "23505") return { error: "Ce code existe déjà dans cette entreprise, y compris parmi les centres archivés." };
  if (code === "P0002") return { error: "Centre introuvable pour cette entreprise." };
  if (code === "22023") return { error: "Vérifiez le code et le libellé." };
  return { error: "Modification non confirmée. Actualisez la page avant de réessayer." };
}

export async function createCostCenter(org: string, _state: FormState, form: FormData): Promise<FormState> {
  const userId = await verifiedUserId();
  if (!userId) return { error: "Vérifiez votre adresse e-mail." };
  const code = field(form, "code");
  const label = field(form, "label");
  if (!uuid.safeParse(org).success || !/^[a-z0-9][a-z0-9_-]{1,23}$/i.test(code) || label.length < 2 || label.length > 80) {
    return { error: "Entrez un code de 2 à 24 caractères et un libellé de 2 à 80 caractères." };
  }
  try {
    await withUser(userId, (sql) => [sql`SELECT app.business_create_cost_center(${org}::uuid,${code},${label})`]);
  } catch (e) { return failure(e); }
  revalidatePath(`/entreprises/${org}/centres-de-couts`);
  return { info: "Centre de coûts créé." };
}

export async function archiveCostCenter(org: string, id: string, _state: FormState): Promise<FormState> {
  const userId = await verifiedUserId();
  if (!userId) return { error: "Vérifiez votre adresse e-mail." };
  if (!uuid.safeParse(org).success || !uuid.safeParse(id).success) return { error: "Centre invalide." };
  try {
    await withUser(userId, (sql) => [sql`SELECT app.business_archive_cost_center(${org}::uuid,${id}::uuid)`]);
  } catch (e) { return failure(e); }
  revalidatePath(`/entreprises/${org}/centres-de-couts`);
  return { info: "Centre de coûts archivé." };
}
