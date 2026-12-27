import { hasFullApp, isDriverPilot, isSiteOpen } from "@/lib/pilot-config";

type Env = Record<string, string | undefined>;

/** Vraie version publiée mais pas encore ouverte (sans RELAIS_SITE_OUVERT=1) : comptes sur invitation. Jamais le pilote. */
export const isPrivateStage = (env: Env): boolean => env.VERCEL_ENV === "production" && !isDriverPilot(env) && hasFullApp(env) && !isSiteOpen(env);

/** RELAIS_INVITES : adresses e-mail séparées par des virgules. Liste vide pendant la phase privée : personne n'entre. */
export function isInvited(email: string | null | undefined, env: Env): boolean {
  if (!isPrivateStage(env)) return true;
  const wanted = email?.trim().toLowerCase();
  return !!wanted && (env.RELAIS_INVITES ?? "").toLowerCase().split(/[\s,;]+/).includes(wanted);
}

export const PRIVATE_NOTICE = "Relais VTC est en essai privé. Les comptes sont ouverts sur invitation.";
