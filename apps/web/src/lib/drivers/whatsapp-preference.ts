import { isDriverPilot } from "../pilot-config";

type Env = Record<string, string | undefined>;
/** Aucune préférence n'est proposée avant l'application de la migration au pilote. */
export function whatsAppPreferenceEnabled(env: Env): boolean {
  return env.VERCEL_ENV === "preview" && isDriverPilot(env) && env.RELAIS_PILOT_WHATSAPP_PREFERENCES === "1";
}

export function parseWhatsAppChoice(value: unknown): boolean | null {
  return value === "connect" ? true : value === "disconnect" ? false : null;
}

/** Conditions cumulatives pour un futur adaptateur WhatsApp ; aucune API n'est appelée ici. */
export function mayReplyOnWhatsApp(input: {
  optedIn: boolean; connectionVerified: boolean; inboundVerified: boolean;
  sameDriver: boolean; automationEnabled: boolean;
}): boolean {
  return input.optedIn === true && input.connectionVerified === true && input.inboundVerified === true
    && input.sameDriver === true && input.automationEnabled === true;
}
