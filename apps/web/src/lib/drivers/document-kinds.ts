/** Types de pièces justificatives (partagé avec les écrans clients du navigateur : aucun accès à la base ici). */
export const DOC_KINDS = {
  carte_vtc: "Carte professionnelle VTC",
  permis: "Permis de conduire",
  registre_vtc: "Inscription au registre VTC",
  assurance_rc: "Assurance RC professionnelle",
  kbis: "Kbis ou avis de situation",
  carte_grise: "Carte grise",
  controle_technique: "Contrôle technique",
} as const;
export type DocKind = keyof typeof DOC_KINDS;

// Sous la limite d'envoi des actions serveur (4 Mo, next.config.ts), avec de la marge pour le reste du formulaire.
export const MAX_DOC_BYTES = 4_000_000;
