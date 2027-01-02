/**
 * Lien public d'un chauffeur (/goloire-cab) à partir du nom de sa société.
 * Conforme à la contrainte de app.drivers.slug : ^[a-z0-9]+(-[a-z0-9]+)*$.
 */
/** Liens qui sont des pages du site (même liste que la contrainte drivers_slug_not_reserved, dernière version : migration 0116). */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "espace", "admin", "devis", "api", "connexion", "inscription", "bienvenue", "simulateur", "auth", "compte", "aide", "contact",
  "mentions-legales", "confidentialite", "cgu", "cgv", "chauffeurs", "chauffeur", "reserver", "reservation", "partenaires", "entreprises",
  "plateformes", "assistance", "tarifs", "blog", "suivi", "partenaire", "passager", "document", "documents", "vtc-entreprise", "guides", "trajets",
]);

export function slugify(name: string, n?: number): string {
  let s = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  if (!s) s = "chauffeur-vtc";
  if (RESERVED_SLUGS.has(s)) s = `${s}-vtc`;
  return n && n >= 2 ? `${s}-${n}` : s;
}
