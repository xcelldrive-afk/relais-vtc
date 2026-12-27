import { notFound, redirect } from "next/navigation";
import { NotAdminError, requireAdminId } from "@/lib/admin";
import { NotSignedInError } from "@/lib/auth";

/** Pages et actions d'administration : identifiant de l'administrateur ; sinon connexion, ou « introuvable » pour un autre compte. */
export async function adminIdOrNotFound(): Promise<string> {
  try {
    return await requireAdminId();
  } catch (e) {
    if (e instanceof NotSignedInError) redirect("/connexion");
    if (e instanceof NotAdminError) notFound();
    throw e;
  }
}
