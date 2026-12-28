/**
 * Suivi des erreurs sans freiner l'affichage : l'outil (environ 75 Ko) n'arrive qu'une fois la page affichée.
 * Les erreurs survenues avant sont gardées, puis envoyées avec lui.
 */
import type * as SentryModule from "@sentry/nextjs";

let sentry: typeof SentryModule | null = null;
const MAX_EARLY = 10;

export function startSentry(load: () => Promise<typeof SentryModule>, init: (s: typeof SentryModule) => void): void {
  const early: unknown[] = [], keep = (e: Event) => { if (early.length < MAX_EARLY) early.push((e as ErrorEvent).error ?? (e as PromiseRejectionEvent).reason ?? e.type); };
  addEventListener("error", keep); addEventListener("unhandledrejection", keep);
  let started = false;
  const go = () => {
    if (started) return;
    started = true;
    void load().then((s) => {
      removeEventListener("error", keep); removeEventListener("unhandledrejection", keep);
      init(s); sentry = s;
      for (const e of early) s.captureException(e);
    }).catch(() => { started = false; });
  };
  const idle = () => (typeof requestIdleCallback === "function" ? requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 1500));
  if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
  // Une erreur grave n'attend pas.
  addEventListener("error", go, { once: true });
}

/** Changement de page : suivi dès que l'outil est là. */
export const onTransition: typeof SentryModule.captureRouterTransitionStart = (...args) => { sentry?.captureRouterTransitionStart(...args); };
