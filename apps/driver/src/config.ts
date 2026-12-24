/** Adresse du site : fixée à la compilation, jamais reçue d'une page. */
const raw = process.env.EXPO_PUBLIC_RELAIS_URL ?? "";
export const SITE = /^https:\/\/[a-z0-9.-]+$/i.test(raw) ? raw : null;

/** Version de test protégée par Vercel seulement. À laisser vide dès qu'un domaine public existe. */
const bypass = process.env.EXPO_PUBLIC_VERCEL_BYPASS ?? "";
export const siteHeaders: Record<string, string> = bypass ? { "x-vercel-protection-bypass": bypass } : {};
export const pageHeaders: Record<string, string> = bypass ? { ...siteHeaders, "x-vercel-set-bypass-cookie": "true" } : {};
