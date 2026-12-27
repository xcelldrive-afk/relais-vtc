import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  // Pas de Session Replay pour l'instant : il sera ajouté avec masquage de tous les textes et champs.
  Sentry.init({ dsn, ...sentryOptions });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
