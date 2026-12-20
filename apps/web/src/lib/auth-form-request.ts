import { errorCode } from "./auth-messages";

/** Ne relaie ni le message brut du fournisseur ni les champs du formulaire. */
export async function authFormErrorCode(request: () => Promise<{ error?: unknown }>): Promise<string | null> {
  try {
    const { error } = await request();
    return error ? (errorCode(error) ?? "UNKNOWN_AUTH_ERROR") : null;
  } catch {
    return "AUTH_UNAVAILABLE";
  }
}
