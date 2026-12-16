import { redirect } from "next/navigation";
import { NoDriverProfileError, NotSignedInError, requireDriverId } from "@/lib/auth";

/** Pour les pages et actions de l'espace : identifiant du chauffeur, sinon redirection vers la bonne étape. */
export async function driverIdOrRedirect(): Promise<string> {
  try {
    return await requireDriverId();
  } catch (e) {
    if (e instanceof NotSignedInError) redirect("/connexion");
    if (e instanceof NoDriverProfileError) redirect("/bienvenue");
    throw e;
  }
}
