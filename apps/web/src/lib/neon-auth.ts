/**
 * Instance serveur de Neon Auth (Managed Better Auth), créée au premier appel.
 * Les journaux ne reprennent que le message et le code d'erreur, jamais le contenu des requêtes
 * (mots de passe, codes reçus par e-mail).
 */
import { createNeonAuth } from "@neon/auth/next/server";

type NeonAuth = ReturnType<typeof createNeonAuth>;
let instance: NeonAuth | null = null;

const safeMeta = (meta?: unknown) => {
  const code = (meta as { code?: unknown } | undefined)?.code;
  return typeof code === "string" ? { code } : undefined;
};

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
      error: (message: string, meta?: unknown) => console.error(`[auth] ${message}`, safeMeta(meta) ?? ""),
      warn: (message: string, meta?: unknown) => console.warn(`[auth] ${message}`, safeMeta(meta) ?? ""),
    },
  });
  return instance;
}
