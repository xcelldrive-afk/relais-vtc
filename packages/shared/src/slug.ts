/**
 * Lien public d'un chauffeur (/goloire-cab) à partir du nom de sa société.
 * Conforme à la contrainte de app.drivers.slug : ^[a-z0-9]+(-[a-z0-9]+)*$.
 */
export function slugify(name: string, n?: number): string {
  let s = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  if (!s) s = "chauffeur";
  return n && n >= 2 ? `${s}-${n}` : s;
}
