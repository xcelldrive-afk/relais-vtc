import { expect, it } from "vitest";
import { authErrorMessage } from "./auth-messages";
import { authSpace, spaceHome, spaceQuery } from "./auth-space";

it("n'accepte que les espaces connus, et rien hors de l'appli complète", () => {
  expect(authSpace("entreprise", true)).toBe("entreprise");
  for (const v of ["https://evil.test", "/admin", "", undefined, null]) expect(authSpace(v, true)).toBeNull();
  expect(authSpace("entreprise", false)).toBeNull();
  expect(spaceHome(authSpace("//evil.test", true), "/espace")).toBe("/espace");
  expect([spaceHome("entreprise", "/espace"), spaceQuery("entreprise"), spaceQuery("passager", false), spaceQuery(null)]).toEqual(["/entreprises", "?espace=entreprise", "&espace=passager", ""]);
});
it("vouvoie les clients dans chaque message d'erreur, et tutoie les chauffeurs", () => {
  const codes = ["INVALID_ORIGIN", "AUTH_UNAVAILABLE", "NETWORK_X", "EMAIL_EXISTS", "INVALID_PASSWORD", "RATE_LIMIT", "FAILED_TO_SEND_EMAIL", "OTP", "EMAIL_NOT_VERIFIED", "PASSWORD_TOO_SHORT", undefined];
  for (const c of codes) expect(authErrorMessage(c, true)).not.toMatch(/(^|[\s’'])(ton|ta|tes|tu|toi|t[’']a)(\s|$|[’'])|Réessaie\b|Attends|Demande un|Confirme d|Connecte-toi|Ouvre /);
  expect(authErrorMessage("EMAIL_EXISTS")).toContain("Connecte-toi");
});
