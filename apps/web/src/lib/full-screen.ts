/** Écrans pleins (conduite, offre, pancarte) : l'en-tête, la navigation et le pied de page s'effacent, aussi pour le clavier. */
export const isFullScreen = (path: string | null): boolean => /^\/espace\/(conduite|propositions\/offre|courses\/[^/]+\/pancarte)(\/|$)/.test(path ?? "");
