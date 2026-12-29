/** Comparer ce qui est écrit ou dit avec les noms trouvés. Sans réseau ni donnée volumineuse : utilisable dans la page. */
import { crowKm, inMetropolitanFrance } from "@relais/shared";
import type { Place, Point } from "@/lib/address-search";
import { norm, words } from "./known";

export const STREET = new Set(["rue", "avenue", "boulevard", "place", "quai", "chemin", "allee", "route", "impasse", "square", "cours", "passage"]);
const SHORT: Record<string, string> = { bd: "boulevard", bld: "boulevard", boul: "boulevard", av: "avenue", ave: "avenue", ch: "chemin", che: "chemin", rte: "route", pl: "place", imp: "impasse", sq: "square", st: "saint", ste: "sainte" };
/** Mots qui ne suffisent pas à reconnaître un lieu. */
export const COMMON = new Set([...STREET, "hotel", "restaurant", "gare", "aeroport", "parc", "centre", "ville", "stade", "salle", "parking", "chateau", "cafe", "residence", "clinique", "hopital", "ecole", "lycee", "bis", "ter"]);
/** Nom d'usage → nom dans la base publique. */
export const ALIAS: [RegExp, string][] = [
  [/^(?:chu|hopital)(?: hotel dieu)?(?: nantes)$|^chu hotel dieu$/, "Hôtel-Dieu Nantes"],
  [/^zenith nantes(?: metropole)?$/, "Boulevard du Zénith Saint-Herblain"],
];

export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length]!;
}
/** Une faute de frappe, ou la même chose à l'oreille : « belami » et « Bellamy ». */
export const same = (a: string, b: string) => a === b || (!/\d/.test(a + b) && (distance(a, b) <= (a.length >= 8 ? 2 : a.length >= 5 ? 1 : 0) || (a.length >= 5 && sound(a) === sound(b))));

/** Ce qu'on entend, écrit simplement : « vert tout » et « Vertou » donnent la même suite. */
export function sound(name: string): string {
  return norm(name.toLowerCase().replace(/œ/g, "e").replace(/(?:ée?s?|er|ez)(?!\p{L})/gu, "ei")).split(" ").map((w) => w.replace(/(?<=.{2})(?:es|[tdszxe]|lt)$/, "")).join("")
    .replace(/ph/g, "f").replace(/eaux?|aux?/g, "o").replace(/ou/g, "u").replace(/ai|ei|er$|ez$/g, "e").replace(/qu?|c(?![eiyh])|ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/y/g, "i").replace(/(?<![cs])h/g, "").replace(/an|en|am|em/g, "an").replace(/(.)\1+/g, "$1");
}
/** « Vertou (44), centre » : le nom de la ville seul. */
export const townName = (label: string) => label.replace(/ \(\d\w\)/, "").replace(/, centre$/, "");
/** Résultats qui contiennent les mots cherchés, du plus juste au moins juste. `typing` : le dernier mot est peut-être en cours de frappe. */
export function rank(q: string, places: Place[], near: Point | null, typing = false): { place: Place; missing: number; exact: boolean }[] {
  const said = words(q).filter((w) => !/^\d+$/.test(w)).map((w) => SHORT[w] ?? w), own = said.filter((w) => !COMMON.has(w)), need = own.length ? own : said;
  const last = said.at(-1);
  const fits = (w: string, l: string) => same(w, l) || (typing && w === last && l.startsWith(w));
  const rows = places.filter(inMetropolitanFrance).map((place) => {
    // « Guist'Hau » s'écrit aussi « guisthau ».
    const parts = words(place.label), label = [...parts, ...parts.slice(1).map((w, i) => parts[i]! + w)], lacks = (list: string[]) => list.filter((w) => !label.some((l) => fits(w, l))).length;
    return { place, missing: place.match ? 0 : lacks(said), ok: place.match || !lacks(need), exact: words(townName(place.label)).join(" ") === words(q).join(" ") };
  }).filter((r) => r.ok);
  const far = (r: { place: Place }) => (near ? crowKm(r.place, near) : 0);
  return rows.sort((a, b) => Number(b.exact) - Number(a.exact) || a.missing - b.missing || far(a) - far(b));
}
