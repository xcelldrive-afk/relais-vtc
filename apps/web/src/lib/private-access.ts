import { hasFullApp, isDriverPilot, isSiteOpen } from "@/lib/pilot-config";

type Env = Record<string, string | undefined>;

/** Vraie version publiée mais pas encore ouverte (sans RELAIS_SITE_OUVERT=1) : comptes sur invitation. Jamais le pilote. */
export const isPrivateStage = (env: Env): boolean => env.VERCEL_ENV === "production" && !isDriverPilot(env) && hasFullApp(env) && !isSiteOpen(env);

/**
 * Comptes ouverts à tous pendant l'essai (RELAIS_COMPTES_OUVERTS=1) : plus d'invitation, mais l'adresse e-mail doit être confirmée.
 * Le site reste en essai : aucun paiement en ligne. Une fiche chauffeur reste vérifiée à la main avant toute course.
 */
export const accountsOpen = (env: Env): boolean => isPrivateStage(env) && env.RELAIS_COMPTES_OUVERTS === "1";

/** RELAIS_INVITES : adresses e-mail séparées par des virgules. Liste vide pendant la phase privée : personne n'entre. */
export function isInvited(email: string | null | undefined, env: Env): boolean {
  if (!isPrivateStage(env)) return true;
  const wanted = email?.trim().toLowerCase();
  if (accountsOpen(env)) return !!wanted;
  return !!wanted && (env.RELAIS_INVITES ?? "").toLowerCase().split(/[\s,;]+/).includes(wanted);
}

/** Bandeau « version de test » : pilote et aperçus. Jamais sur le vrai site, ouvert ou en essai. */
export const showsTestBanner = (env: Env): boolean => !isSiteOpen(env) && !isPrivateStage(env);

export const OPEN_NOTICE = "Compte ouvert à tous les chauffeurs VTC. Ta fiche, ta carte VTC et ton assurance sont vérifiées avant ta première course.";
export const OPEN_CLIENT_NOTICE = "Inscription ouverte à tous. Un code envoyé par e-mail confirme votre adresse.";
export const PRIVATE_NOTICE = "Relais VTC est en essai privé. Les comptes sont ouverts sur invitation.";
