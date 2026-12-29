import "server-only";
/**
 * Champ d'adresse : ce qui est proposé pendant la frappe. La recherche publique (IGN) trouve bien les numéros et les rues, mais mal les villes et les gares
 * en cours de frappe (« gare nan » : Nanterre, « vert » : rien pour Vertou). Nos listes passent devant ; rien de plus n'est envoyé à l'extérieur.
 */
import { bookingPlace, crowKm, DESTINATIONS, hubPlace, TRANSPORT_HUBS } from "@relais/shared";
import type { Place, Point } from "@/lib/address-search";
import { knownPlaces, norm, vagueKind, words } from "./known";
import { placesLike } from "./places";
import { ALIAS, COMMON, distance, rank, sound, STREET, townName } from "./match";
import data from "./towns.json";

type Town = { name: string; dept: string; lat: number; lon: number; pop: number; full: string; short: string };
let list: Town[] | null = null, sounds: Map<Town, string> | null = null;
const towns = () => (list ??= data.towns.map((row) => { const [name, dept, lat, lon, pop] = row.split("|") as [string, string, string, string, string]; return { name, dept, lat: +lat, lon: +lon, pop: +pop, full: norm(name), short: words(name).join(" ") }; }));
const townPlace = (t: Town): Place => ({ label: `${t.name} (${t.dept}), centre`, lat: t.lat, lon: t.lon, kind: "poi" });
/** Une grande ville d'abord, sauf si une autre est bien plus près du trajet. */
const weight = (t: Town, near: Point | null) => Math.log(t.pop + 1) - (near ? crowKm(t, near) / 40 : 0);

/** Villes dont le nom commence par ce qui est écrit : « vert » → Vertou. */
export function townsLike(q: string, near: Point | null): Place[] {
  const full = norm(q).replace(/ ?\bcentre(?: ville)?\b/, "").trim(), short = words(full).join(" ");
  if (short.length < 3 || /\d/.test(full) || COMMON.has(short.split(" ")[0]!)) return [];
  const article = /^(?:la|le|les|l) /.test(full);
  return towns().filter((t) => t.full.startsWith(full) || (!article && t.short.startsWith(short)))
    // Un nom écrit en entier compte un peu plus : « Guer » ne cache pas Guérande.
    .map((t) => ({ t, w: weight(t, near) + (t.full === full || t.short === short ? 0.8 : 0) })).sort((a, b) => b.w - a.w).slice(0, 3).map((x) => townPlace(x.t));
}
/** Faute de frappe ou d'oreille : « guerrande », « carkefou ». */
function townsNear(q: string, near: Point | null): Place[] {
  const short = words(q).join(" ");
  if (short.length < 5 || /\d/.test(short) || words(q).some((w) => COMMON.has(w))) return [];
  const big = towns().filter((t) => t.pop >= 2);
  sounds ??= new Map(big.map((t) => [t, sound(t.name)]));
  const key = sound(q), most = short.length >= 8 ? 2 : 1;
  return big.map((t) => ({ t, d: sounds!.get(t) === key ? 0.5 : Math.abs(t.short.length - short.length) > most ? 9 : distance(short, t.short) })).filter((x) => x.d <= most)
    .sort((a, b) => a.d - b.d || weight(b.t, near) - weight(a.t, near)).slice(0, 2).map((x) => townPlace(x.t));
}
/** Gares et aéroports : « gare nan », « aéro », « montparnasse », « nantes ». */
function hubsLike(q: string, near: Point | null): Place[] {
  const said = words(q).filter((w) => w !== "sncf"), first = said[0] ?? "";
  const kind = first === "gare" ? "gare" : first.length >= 4 && "aeroport".startsWith(first) ? "aeroport" : null, rest = kind ? said.slice(1) : said;
  if (kind ? false : rest.join("").length < 5) return [];
  const hubs = TRANSPORT_HUBS.filter((h) => { const name = words(`${h.name} ${kind ? h.cityName : ""}`); return (!kind || h.kind === kind) && rest.every((w) => name.some((n) => n.startsWith(w))); });
  return (near ? [...hubs].sort((a, b) => crowKm(a, near) - crowKm(b, near)) : hubs).slice(0, 3).map(hubPlace);
}
/** On n'arrive pas en voiture au pied de l'abbaye : c'est le parking qu'il faut. */
const MONT = bookingPlace("mont-saint-michel-parking")!;
const destinationsLike = (q: string): Place[] => { const s = words(q).join(" "); return s.length < 3 ? [] : /^mont (?:saint|st) mi/.test(s) ? [MONT] : DESTINATIONS.filter((d) => words(d.name).join(" ").startsWith(s)).map((d) => ({ label: d.label, lat: d.lat, lon: d.lon, kind: "poi" as const })); };

/** Sans autre repère, « la gare » est celle de Nantes : le nom complet est toujours affiché. */
const HOME: Point = { lat: 47.218, lon: -1.554 };
const MAX = 5;
export type Suggested = { places: Place[]; /** Rien ne correspond vraiment : ce sont les lieux les plus proches trouvés. */ approx: boolean };
export type Ign = (q: string, near: Point | null) => Promise<Place[] | null>;

/** `null` : service en panne et rien dans nos listes. */
export async function suggest(text: string, near: Point | null, ign: Ign): Promise<Suggested | null> {
  const q = text.trim().replace(/(^|\s)st(e?)[ .-]+(?=\p{L})/giu, "$1saint$2-");
  if (vagueKind(q)) { const at = knownPlaces(q, near ?? HOME); return { places: at.length ? at : hubsLike(q, near ?? HOME), approx: false }; }
  const street = /^\d/.test(q) || STREET.has(norm(q).split(" ")[0]!), alias = ALIAS.find(([re]) => re.test(words(q).join(" ")))?.[1];
  const asked = alias ?? q, city = / (?:à|a) |\b\d{5}\b/i.test(q);
  const [wide, local] = await Promise.all([ign(asked, null), near && !city ? ign(asked, near) : null]);
  const raw = [...(local ?? []), ...(wide ?? [])], ranked = rank(asked, raw, near, true);
  const found = ranked.map((r) => r.place);
  let places: Place[];
  // « Passage Pommeraye » est une rue et un monument.
  if (street) places = /^\d/.test(q) ? found : [...found, ...placesLike(q, near ?? HOME).filter((k) => k.named).map((k) => k.place)];
  else {
    const hubs = hubsLike(q, near), typed = /^(?:gare|aero)/.test(norm(q)), towns = townsLike(q, near), sites = [...knownPlaces(q), ...destinationsLike(q)];
    const ours = typed ? [...knownPlaces(q), ...hubs] : [...sites, ...towns, ...hubs];
    const known = towns.length && words(q).length === 1 && words(q)[0]!.length < 4 ? [] : placesLike(q, near ?? HOME), exact = known.filter((k) => k.sure).map((k): Place => ({ ...k.place, match: true })), nearly = known.filter((k) => !k.sure).map((k) => k.place);
    const guess = ours.length || exact.length ? [] : townsNear(q, near);
    // Une vraie ville à une lettre près passe devant un hameau : « guerrande » en est un, à Ploudiry.
    // Le nom d'une ville seul : la ville d'abord. Sinon le lieu qui porte tous les mots, puis l'IGN, puis les noms approchants.
    const star = exact.find((p) => known.some((k) => k.named && k.place.label === p.label)), whole = norm(q), town = !!towns[0] && norm(townName(towns[0].label)) === whole;
    // « Louvre » : le musée, avant Louvres dans le Val-d'Oise. « Chambord » écrit en entier reste la ville.
    places = star && !typed && !sites.length && !town ? [star, ...ours.slice(0, 2), ...exact, ...found] : ours.length ? [...ours.slice(0, exact.length ? 3 : MAX), ...exact, ...found] : [...exact.slice(0, 4), ...guess, ...found, ...nearly];
  }
  const list = unique(places).slice(0, MAX);
  if (list.length) return { places: list, approx: false };
  if (!wide && !local) return null;
  const others = unique(rank("", raw, near).map((r) => r.place)).slice(0, 3);
  return { places: others, approx: others.length > 0 };
}
/** Un même lieu ne sort qu'une fois : « Vertou », « Vertou (44), centre », « La Baule, centre » et « La Baule-Escoublac ». */
function unique(places: Place[]): Place[] {
  const kept: Place[] = [];
  for (const p of places) {
    const name = norm(townName(p.label)), town = p.kind === "poi" && !/,/.test(townName(p.label));
    if (!kept.some((k) => k.label === p.label || (town && k.kind === "poi" && crowKm(k, p) < 10 && (norm(townName(k.label)) === name || name.startsWith(`${norm(townName(k.label))} escoublac`))))) kept.push(p);
  }
  return kept;
}
