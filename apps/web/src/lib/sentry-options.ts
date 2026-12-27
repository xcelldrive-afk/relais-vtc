/**
 * Réglages Sentry communs (navigateur, serveur, edge). Projet relais-vtc-web, organisation xcell-carsservices (UE).
 * Données personnelles : on n'envoie ni utilisateur, ni cookies, ni corps de requête, ni paramètres d'URL
 * (les adresses des clients passent dans les URL de l'API).
 */
import type { BrowserOptions } from "@sentry/nextjs";

export const sentryOptions: Pick<BrowserOptions, "environment" | "tracesSampleRate" | "dataCollection"> = {
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV ?? "development",
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.2 : 1,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ["user-agent", "content-type", "accept-language"] }, response: false },
    httpBodies: [],
    urlQueryParams: false,
  },
};
