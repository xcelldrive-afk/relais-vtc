import { describe, expect, it } from "vitest";
import { authErrorMessage } from "./auth-messages";

describe("authErrorMessage", () => {
  it.each([
    ["INVALID_EMAIL_OR_PASSWORD", "E-mail ou mot de passe incorrect."],
    ["invalid_credentials", "E-mail ou mot de passe incorrect."],
    ["USER_ALREADY_EXISTS", "Un compte existe déjà avec cet e-mail. Connecte-toi."],
    ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "Un compte existe déjà avec cet e-mail. Connecte-toi."],
    ["user_already_exists", "Un compte existe déjà avec cet e-mail. Connecte-toi."],
    ["INVALID_OTP", "Code faux ou expiré. Demande un nouveau code."],
    ["OTP_EXPIRED", "Code faux ou expiré. Demande un nouveau code."],
    ["EMAIL_NOT_VERIFIED", "Confirme d'abord ton e-mail avec le code reçu."],
    ["PASSWORD_TOO_SHORT", "Ton mot de passe doit faire au moins 10 caractères."],
    ["NETWORK_TIMEOUT", "Connexion impossible pour le moment. Réessaie dans un instant."],
    ["TOO_MANY_REQUESTS", "Trop d'essais. Attends une minute puis réessaie."],
    [undefined, "Une erreur est survenue. Réessaie."],
    ["QUELQUE_CHOSE", "Une erreur est survenue. Réessaie."],
  ])("%s", (code, msg) => expect(authErrorMessage(code)).toBe(msg));
});
