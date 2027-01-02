/**
 * Instance serveur de Neon Auth (Managed Better Auth), créée au premier appel.
 * Les journaux ne reprennent que des catégories connues et un statut HTTP.
 * Le message, l'URL et les métadonnées arbitraires du SDK restent privés.
 */
import { createNeonAuth } from "@neon/auth/next/server";
import { sdkAuthDiagnostic } from "./auth-diagnostics";

type NeonAuth = ReturnType<typeof createNeonAuth>;
let instance: NeonAuth | null = null;

export function getAuth(): NeonAuth {
  if (instance) return instance;
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!baseUrl) throw new Error("NEON_AUTH_BASE_URL manquante");
  if (!secret || secret.length < 32) throw new Error("NEON_AUTH_COOKIE_SECRET manquant ou trop court (32 caractères au moins)");
  instance = createNeonAuth({
    baseUrl,
    cookies: { secret },
    logLevel: "warn",
    logger: {
      error: (_message: string, meta?: unknown) => console.error("[auth-sdk]", sdkAuthDiagnostic(meta)),
      warn: (_message: string, meta?: unknown) => console.warn("[auth-sdk]", sdkAuthDiagnostic(meta)),
    },
  });
  return instance;
}
