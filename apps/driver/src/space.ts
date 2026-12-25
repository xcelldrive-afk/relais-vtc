/** Une seule appli, deux entrées : réserver une course, ou travailler comme chauffeur. */
export type SpaceName = "client" | "chauffeur";
/** Première page de chaque espace. Le site décide ensuite s'il faut se connecter. */
export const FIRST_PAGE: Record<SpaceName, string> = { client: "/reserver", chauffeur: "/espace" };
export const parseSpace = (v: unknown): SpaceName | null => (v === "client" || v === "chauffeur" ? v : null);

/** Une notification de course ouvre toujours l'espace chauffeur ; sinon, le dernier choix ; sinon, on demande. */
export function startOf(saved: unknown, pushed: string | null): { space: SpaceName; path: string } | null {
  if (pushed) return { space: "chauffeur", path: pushed };
  const space = parseSpace(saved);
  return space && { space, path: FIRST_PAGE[space] };
}
