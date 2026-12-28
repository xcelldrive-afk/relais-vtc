/**
 * Du lieu entendu aux adresses proposées. La recherche publique (IGN) renvoie toujours quelque chose : « La Baule » donne d'abord un hameau du Lot,
 * « Hôtel Oceania » donne l'Hôtel-Dieu. Ici, un résultat qui ne contient pas les mots dits n'est jamais proposé.
 */
import type { Place, Point } from "@/lib/address-search";
import { knownPlaces, norm, vagueKind, words } from "@/lib/addresses/known";
import { ALIAS, COMMON, distance, rank, sound, STREET } from "@/lib/addresses/match";
import { SPOKEN_NAMES } from "./names";

export type Lookup = (query: string, near: Point | null) => Promise<Place[] | null>;
/** `sure` : un seul lieu possible (gare nommée, numéro et rue). Il est repris sans question, et reste modifiable au récapitulatif. */
export type Found = { places: Place[]; sure: boolean };

const SOUNDS = SPOKEN_NAMES.map((name) => ({ name, key: sound(name) }));
/** Nom proche à l'oreille, ou `null`. Sert de proposition, jamais de réponse. */
export function soundsLike(q: string): string | null {
  const key = sound(q);
  if (key.length < 4 || /\d/.test(q) || words(q).some((w) => COMMON.has(w))) return null;
  const best = SOUNDS.map((s) => ({ name: s.name, d: distance(key, s.key) })).sort((a, b) => a.d - b.d)[0]!;
  return best.d <= (key.length >= 9 ? 2 : 1) ? best.name : null;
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
