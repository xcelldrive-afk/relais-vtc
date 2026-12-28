import { onTransition, startSentry } from "@/lib/sentry-lazy";
import { sentryOptions } from "@/lib/sentry-options";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
// Pas de Session Replay pour l'instant : il sera ajouté avec masquage de tous les textes et champs.
if (dsn) startSentry(() => import("@sentry/nextjs"), (s) => { s.init({ dsn, ...sentryOptions }); });

export const onRouterTransitionStart = onTransition;
