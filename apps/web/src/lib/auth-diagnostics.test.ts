import { afterEach, expect, it, vi } from "vitest";
import { authErrorMessage } from "./auth-messages";
import { authFormErrorCode } from "./auth-form-request";
import { sdkAuthDiagnostic } from "./auth-diagnostics";

afterEach(() => vi.restoreAllMocks());

it("limite les métadonnées des journaux SDK à un code connu et un statut HTTP", () => {
  expect(sdkAuthDiagnostic({ code: "NETWORK_TIMEOUT", status: 503, detail: "donnée de test" })).toEqual({ code: "NETWORK_TIMEOUT", status: 503 });
  expect(sdkAuthDiagnostic({ code: "donnée de test", status: "503" })).toEqual({ code: "UNKNOWN_AUTH_ERROR" });
  expect(sdkAuthDiagnostic(null)).toEqual({ code: "UNKNOWN_AUTH_ERROR" });
});
it("ne laisse pas un code inconnu imiter une erreur de confirmation", async () => {
  expect(await authFormErrorCode(async () => ({ error: { code: "FAKE_ALREADY_EXISTS" } }))).toBe("UNKNOWN_AUTH_ERROR");
});
it("distingue saturation et panne d'envoi d'un code erroné", () => {
  expect(authErrorMessage("TOO_MANY_ATTEMPTS")).toContain("Trop d'essais");
  expect(authErrorMessage("FAILED_TO_SEND_EMAIL")).toContain("envoi");
  expect(authErrorMessage("WEBHOOK_DELIVERY_FAILED")).toContain("envoi");
});
