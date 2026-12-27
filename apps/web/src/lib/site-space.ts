/**
 * Deux sites dans une même adresse : le côté client (vouvoiement) et le côté chauffeur (tutoiement).
 * L'en-tête et le pied de page suivent l'espace, un seul lien discret mène de l'un à l'autre.
 */
export type SiteSpace = "client" | "chauffeur" | "neutre";
export const DRIVER_HOME = "/chauffeur";

/** Pages ouvertes par le film : l'en-tête se pose dessus, en clair. */
export const hasFilm = (path: string) => path === "/" || path === DRIVER_HOME || path === "/chauffeurs/nantes";

const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`);
/** Les pages de connexion servent aux deux : c'est « ?espace= » qui décide. */
export const isAuthPath = (path: string) => under(path, "/connexion") || under(path, "/inscription");

export function siteSpace(path: string, espace: string | null = null): SiteSpace {
  if (under(path, DRIVER_HOME) || under(path, "/simulateur") || under(path, "/bienvenue")) return "chauffeur";
  if (under(path, "/connexion/telephone")) return "neutre";
  if (!isAuthPath(path)) return "client";
  return espace === "passager" || espace === "entreprise" ? "client" : espace === "admin" ? "neutre" : "chauffeur";
}
