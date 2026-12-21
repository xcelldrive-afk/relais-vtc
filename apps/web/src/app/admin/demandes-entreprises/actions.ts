"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { isDriverPilot } from "@/lib/pilot-config";

export async function seeRequest(org: string, id: string, _prev: FormState): Promise<FormState> {
  if (!isDriverPilot(process.env)) notFound();
  const admin = await adminIdOrNotFound();
  const uuid = z.uuid();
  if (![org,id].every(v => uuid.safeParse(v).success)) return { error: "Demande invalide." };
  try {
    await withUser(admin, (sql) => [sql`SELECT app.admin_see_business_ops_request(${org}::uuid,${id}::uuid)`]);
  } catch {
    return { error: "Impossible de marquer cette demande comme vue. Actualise la page." };
  }
  revalidatePath("/admin/demandes-entreprises");
  return { info: "Demande marquée comme vue. Rien n’est réservé." };
}
