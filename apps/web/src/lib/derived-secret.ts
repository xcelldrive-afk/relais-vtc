import "server-only";
import { hkdfSync } from "node:crypto";

/**
 * Clé propre à un usage, dérivée du secret de session déjà présent chez l'hébergeur (HKDF-SHA256).
 * Rien de nouveau à copier ni à stocker ; connaître une clé dérivée ne donne ni le secret ni les autres clés.
 */
export function derivedKey(purpose: string, bytes = 32): Buffer | null {
  const secret = process.env.NEON_AUTH_COOKIE_SECRET?.trim() ?? "";
  if (secret.length < 32) return null;
  return Buffer.from(hkdfSync("sha256", secret, "relais-vtc", purpose, bytes));
}
