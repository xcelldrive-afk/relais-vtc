/** Réponses de page (navigation, actualisation, action serveur) : `_rsc` pour les lectures, une requête `fetch` vers une page pour les actions. */
export function isPageResponse(entry: { name: string; initiatorType?: string }, origin: string): boolean {
  if (entry.initiatorType !== "fetch") return false;
  let url: URL;
  try { url = new URL(entry.name); } catch { return false; }
  return url.origin === origin && !url.pathname.startsWith("/api/") && !url.pathname.startsWith("/_next/") && !url.pathname.startsWith("/monitoring");
}

/** Délais des signaux après l'arrivée d'une réponse : le premier suffit presque toujours. */
export const NUDGE_DELAYS_MS = [50, 300, 1000] as const;
