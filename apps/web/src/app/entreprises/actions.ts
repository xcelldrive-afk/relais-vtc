"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { isDriverPilot } from "@/lib/pilot-config";

export async function registerBusinessAccess(_state: FormState): Promise<FormState> {
  if (!isDriverPilot(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  if (!user.emailVerified) return { error: "Vérifie ton adresse e-mail avant de demander un accès." };
  try {
    await withUser(user.id, (sql) => [sql`SELECT app.business_register_account()`]);
  } catch {
    return { error: "Impossible de préparer ton accès pour le moment." };
  }
  revalidatePath("/entreprises");
  return { info: "Référence prête." };
}
