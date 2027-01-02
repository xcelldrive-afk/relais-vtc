/** Une seule appli, trois entrées : réserver une course, travailler comme chauffeur, ou administrer Relais VTC. */
export type SpaceName = "client" | "chauffeur" | "admin";
/** Première page de chaque espace. Le site décide ensuite s'il faut se connecter. */
export const FIRST_PAGE: Record<SpaceName, string> = { client: "/reserver", chauffeur: "/espace", admin: "/admin" };
export const parseSpace = (v: unknown): SpaceName | null => (v === "client" || v === "chauffeur" || v === "admin" ? v : null);

/** Une notification de course ouvre toujours l'espace chauffeur ; sinon, le dernier choix ; sinon, on demande. */
export function startOf(saved: unknown, pushed: string | null): { space: SpaceName; path: string } | null {
  if (pushed) return { space: "chauffeur", path: pushed };
  const space = parseSpace(saved);
  return space && { space, path: FIRST_PAGE[space] };
}
