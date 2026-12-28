export type Crumb = { name: string; path: string };
export const departmentPath = (slug: string) => `/chauffeurs/departement/${slug}`;

const SUFFIX = " · Relais VTC", MAX = 62;
/** Le premier titre qui tient en entier dans un résultat de recherche ; la marque seulement s'il reste de la place. */
export function fitTitle(...candidates: [string, ...string[]]): string {
  return [...candidates.flatMap((c) => [c + SUFFIX, c])].find((c) => c.length <= MAX) ?? candidates.at(-1)!;
}
/** Une phrase obligatoire, puis des précisions tant que la place le permet. */
export function fitDescription(start: string, extras: string[], end: string, max = 158): string {
  let out = start;
  for (const x of extras) if (`${out} ${x} ${end}`.length <= max) out = `${out} ${x}`;
  return `${out} ${end}`.trim();
}

/** « à Nantes », « au Mans », « aux Sables-d'Olonne ». */
export const atPlace = (n: string): string => (/^Le /.test(n) ? `au ${n.slice(3)}` : /^Les /.test(n) ? `aux ${n.slice(4)}` : `à ${n}`);
