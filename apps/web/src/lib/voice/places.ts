/**
 * Du lieu entendu aux adresses proposées. La recherche publique (IGN) renvoie toujours quelque chose : « La Baule » donne d'abord un hameau du Lot,
 * « Hôtel Oceania » donne l'Hôtel-Dieu. Ici, un résultat qui ne contient pas les mots dits n'est jamais proposé.
 */
import { crowKm, inMetropolitanFrance } from "@relais/shared";
import type { Place, Point } from "@/lib/address-search";
import { knownPlaces, norm, vagueKind, words } from "@/lib/known-places";
import { SPOKEN_NAMES } from "./names";

export type Lookup = (query: string, near: Point | null) => Promise<Place[] | null>;
/** `sure` : un seul lieu possible (gare nommée, numéro et rue). Il est repris sans question, et reste modifiable au récapitulatif. */
export type Found = { places: Place[]; sure: boolean };

const STREET = new Set(["rue", "avenue", "boulevard", "place", "quai", "chemin", "allee", "route", "impasse", "square", "cours", "passage"]);
/** Mots qui ne suffisent pas à reconnaître un lieu. */
const COMMON = new Set([...STREET, "hotel", "restaurant", "gare", "aeroport", "parc", "centre", "ville", "stade", "salle", "parking", "chateau", "cafe", "residence", "clinique", "hopital", "ecole", "lycee", "bis", "ter"]);
/** Nom d'usage → nom dans la base publique. */
const ALIAS: [RegExp, string][] = [
  [/^(?:chu|hopital)(?: hotel dieu)?(?: nantes)$|^chu hotel dieu$/, "Hôtel-Dieu Nantes"],
  [/^zenith nantes(?: metropole)?$/, "Boulevard du Zénith Saint-Herblain"],
];

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length]!;
}
const like = (a: string, b: string) => a === b || (!/\d/.test(a + b) && distance(a, b) <= (a.length >= 8 ? 2 : a.length >= 5 ? 1 : 0));

/** Ce qu'on entend, écrit simplement : « vert tout » et « Vertou » donnent la même suite. */
export function sound(name: string): string {
  return norm(name.toLowerCase().replace(/œ/g, "e").replace(/(?:ée?s?|er|ez)(?!\p{L})/gu, "ei")).split(" ").map((w) => w.replace(/(?<=.{2})(?:es|[tdszxe]|lt)$/, "")).join("")
    .replace(/ph/g, "f").replace(/eaux?|aux?/g, "o").replace(/ou/g, "u").replace(/ai|ei|er$|ez$/g, "e").replace(/qu?|c(?![eiyh])|ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/y/g, "i").replace(/(?<![cs])h/g, "").replace(/an|en|am|em/g, "an").replace(/(.)\1+/g, "$1");
}
const SOUNDS = SPOKEN_NAMES.map((name) => ({ name, key: sound(name) }));
/** Nom proche à l'oreille, ou `null`. Sert de proposition, jamais de réponse. */
export function soundsLike(q: string): string | null {
  const key = sound(q);
  if (key.length < 4 || /\d/.test(q) || words(q).some((w) => COMMON.has(w))) return null;
  const best = SOUNDS.map((s) => ({ name: s.name, d: distance(key, s.key) })).sort((a, b) => a.d - b.d)[0]!;
  return best.d <= (key.length >= 9 ? 2 : 1) ? best.name : null;
}

function rank(q: string, places: Place[], near: Point | null): { place: Place; missing: number; exact: boolean }[] {
  const said = words(q).filter((w) => !/^\d+$/.test(w)), own = said.filter((w) => !COMMON.has(w)), need = own.length ? own : said;
  const rows = places.filter(inMetropolitanFrance).map((place) => {
    const label = words(place.label), lacks = (list: string[]) => list.filter((w) => !label.some((l) => like(w, l))).length;
    return { place, missing: lacks(said), ok: !lacks(need), exact: words(place.label).join(" ") === words(q).join(" ") };
  }).filter((r) => r.ok);
  const far = (r: { place: Place }) => (near ? crowKm(r.place, near) : 0);
  return rows.sort((a, b) => Number(b.exact) - Number(a.exact) || a.missing - b.missing || far(a) - far(b));
}

/** `null` : service en panne. Liste vide : rien de sûr, il faut redemander. */
export async function findPlaces(heard: string, near: Point | null, lookup: Lookup): Promise<Found | null> {
  const known = knownPlaces(heard, near), vague = vagueKind(heard);
  if (vague) return { places: known, sure: false };
  if (known.length) return { places: known, sure: known.length === 1 && /^(?:gare|aeroport)/.test(norm(known[0]!.label)) };
  const q = ALIAS.find(([re]) => re.test(words(heard).join(" ")))?.[1] ?? heard;
  const first = await lookup(q, null);
  if (!first) return null;
  let rows = rank(q, first, near);
  if (rows[0]?.exact && rows[0].missing === 0) return { places: [rows[0].place], sure: false };
  const street = words(q).some((w) => STREET.has(w)) || /^\d/.test(q), number = /^\d+/.exec(q)?.[0];
  if (street) {
    // Rue dite sans sa ville : d'abord celle qui est près de l'autre lieu du trajet.
    if (near && !/ (?:à|a) |\d{5}/i.test(q)) { const local = await lookup(q, near); if (local) rows = rank(q, [...local, ...first.filter((p) => !local.some((l) => l.label === p.label))], near); }
    const all = rows.filter((r) => r.missing === 0);
    if (all.length) return { places: all.slice(0, 3).map((r) => r.place), sure: !!number && all.length === 1 && all[0]!.place.kind === "address" && all[0]!.place.label.startsWith(`${number} `) };
    // Nom de rue mal entendu : les rues de la même ville, à choisir.
    const city = /^.* (?:à|a) (.+)$/i.exec(q)?.[1];
    if (!rows.length && city) rows = rank(city, first.filter((p) => p.kind === "address"), near);
    return { places: rows.slice(0, 3).map((r) => r.place), sure: false };
  }
  // Près de l'autre lieu du trajet : « Zénith » n'est pas celui de Toulouse quand on part de Rezé.
  if (near) { const local = await lookup(q, near); if (local) rows = rank(q, [...first, ...local], near); }
  const name = soundsLike(q), guess = name && norm(name) !== norm(q) ? knownPlaces(name)[0] ?? rank(name, (await lookup(name, null)) ?? [], near).find((r) => r.exact)?.place : undefined;
  const seen = new Set<string>(), list = [guess, ...rows.map((r) => r.place)].filter((p): p is Place => !!p && !seen.has(p.label) && !!seen.add(p.label));
  return { places: list.slice(0, 3), sure: false };
}
