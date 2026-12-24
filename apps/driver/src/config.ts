/** Adresse du site : fixée à la compilation, jamais reçue d'une page. */
const raw = process.env.EXPO_PUBLIC_RELAIS_URL ?? "";
export const SITE = /^https:\/\/[a-z0-9.-]+$/i.test(raw) ? raw : null;
