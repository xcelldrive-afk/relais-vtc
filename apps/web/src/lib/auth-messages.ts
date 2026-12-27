/**
 * Messages en français clair pour les erreurs de connexion. Le code brut n'est jamais affiché.
 * Couvre les codes normalisés du SDK (invalid_credentials…) et ceux de Better Auth (INVALID_EMAIL_OR_PASSWORD…).
 */
export const PASSWORD_MIN = 10;

/** Les mêmes messages, au vouvoiement, pour les passagers et les entreprises. */
const FORMAL: [RegExp, string][] = [
  [/Ouvre le lien Relais VTC qui t’a été transmis/, "Ouvrez le lien Relais VTC qui vous a été transmis"], [/Réessaie/, "Réessayez"], [/réessaie/, "réessayez"], [/Attends/, "Attendez"],
  [/Connecte-toi/, "Connectez-vous"], [/Demande un/, "Demandez un"], [/Confirme d'abord ton/, "Confirmez d'abord votre"], [/^Ton /, "Votre "],
];

export function authErrorMessage(code: string | undefined, formal = false): string {
  const text = message(code);
  return formal ? FORMAL.reduce((t, [from, to]) => t.replace(from, to), text) : text;
}

function message(code: string | undefined): string {
  const c = (code ?? "").toUpperCase();
  if (c === "INVALID_ORIGIN" || c === "INVALID_CALLBACK_URL")
    return "La connexion n’est pas disponible depuis cette adresse. Ouvre le lien Relais VTC qui t’a été transmis.";
  if (c === "AUTH_UNAVAILABLE")
    return "Le service de connexion est momentanément indisponible. Réessaie dans un instant.";
  if (c.startsWith("NETWORK_")) return "Connexion impossible pour le moment. Réessaie dans un instant.";
  if (c.includes("ALREADY_EXISTS") || c === "EMAIL_EXISTS") return "Un compte existe déjà avec cet e-mail. Connecte-toi.";
  if (c === "INVALID_EMAIL_OR_PASSWORD" || c === "INVALID_CREDENTIALS" || c === "INVALID_PASSWORD")
    return "E-mail ou mot de passe incorrect.";
  if (c.includes("RATE_LIMIT") || c === "TOO_MANY_REQUESTS" || c === "TOO_MANY_ATTEMPTS") return "Trop d'essais. Attends une minute puis réessaie.";
  if (c === "FAILED_TO_SEND_EMAIL" || c === "WEBHOOK_DELIVERY_FAILED")
    return "L’envoi de l’e-mail est momentanément indisponible. Réessaie plus tard.";
  if (c.includes("OTP")) return "Code faux ou expiré. Demande un nouveau code.";
  if (c === "EMAIL_NOT_VERIFIED" || c === "EMAIL_NOT_CONFIRMED") return "Confirme d'abord ton e-mail avec le code reçu.";
  if (c === "PASSWORD_TOO_SHORT" || c === "WEAK_PASSWORD") return `Ton mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`;
  return "Une erreur est survenue. Réessaie.";
}

/** Code d'une erreur renvoyée par le SDK, quel que soit son type déclaré. */
export function errorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  return typeof code === "string" ? code : undefined;
}
