/** L'espace demandé avant la connexion. C'est seulement une page d'arrivée : chaque espace vérifie lui-même les droits. */
export type AuthSpace = "passager" | "entreprise" | "admin";
const HOME: Record<AuthSpace, string> = { passager: "/passager", entreprise: "/entreprises", admin: "/admin" };

export const authSpace = (value: string | undefined | null, fullApp: boolean): AuthSpace | null =>
  fullApp && (value === "passager" || value === "entreprise" || value === "admin") ? value : null;
export const spaceHome = (space: AuthSpace | null, fallback: string): string => space ? HOME[space] : fallback;
/** « ?espace=… » ou « &espace=… », vide pour un chauffeur. */
export const spaceQuery = (space: AuthSpace | null, first = true): string => space ? `${first ? "?" : "&"}espace=${space}` : "";
/** Les clients (passagers, entreprises) sont vouvoyés, les chauffeurs tutoyés. */
export const isClientSpace = (space: AuthSpace | null): boolean => space === "passager" || space === "entreprise";
