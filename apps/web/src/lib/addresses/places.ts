import "server-only";
/**
 * Hôtels, restaurants, campings, monuments, écoles, services publics… : liste tirée d'OpenStreetMap (ODbL), gardée sur notre serveur.
 * Fabriquée par ops/lieux/fabriquer.py. Le texte reste compressé dans le code, puis en mémoire tel quel : on y cherche des mots, sans base ni service.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { crowKm } from "@relais/shared";
import type { Place, Point } from "@/lib/address-search";
import { norm, words } from "./known";
import { COMMON, distance, sound, STREET } from "./match";

const NL = 10;
let data: Buffer | null = null;
function load(): Buffer {
  if (data) return data;
  try { data = brotliDecompressSync(readFileSync(path.join(process.cwd(), "src/lib/addresses/lieux.txt.br"))); }
  catch { console.error("[adresses] liste des lieux illisible"); data = Buffer.alloc(0); }
  return data;
}
/** Tests : une petite liste à la place de la vraie. */
export function setListForTests(text: string | null): void { data = text === null ? null : Buffer.from(text, "utf8"); }

/** Lignes lues au plus pour une recherche : borne le temps, même pour « nantes ». */
const MOST = 20_000;
/** Mots qui disent le genre du lieu, pas son nom. */
const GENRE_WORDS = new Set([...COMMON, "camping", "mairie", "prefecture", "tribunal", "commissariat", "gendarmerie", "poste", "college", "universite", "faculte", "fac", "musee", "eglise", "cinema", "theatre", "plage", "piscine", "golf", "ehpad", "creche", "maternelle", "bar", "brasserie", "pizzeria", "creperie", "bibliotheque", "mediatheque"]);
type Hit = { name: string; kind: string; /** A sa page Wikipédia. */ famous: boolean; street: string; town: string; dept: string; lat: number; lon: number; said: string[]; townWords: string[] };
function read(line: string): Hit {
  const [said, town, row] = line.split("\t") as [string, string, string], [name, kind, street, city, dept, lat, lon] = row.split("|") as [string, string, string, string, string, string, string];
  return { name, kind: kind.replace("*", ""), famous: kind.endsWith("*"), street, town: city, dept, lat: +lat, lon: +lon, said: said.trim().split(" "), townWords: town.trim().split(" ") };
}
/** Lignes où un mot commence par `start`, et qui contiennent aussi `others`. Le tri se fait sur les octets : seules les bonnes lignes sont lues. */
function scan(start: string, others: string[]): Hit[] {
  const buf = load(), mark = Buffer.from(` ${start}`), marks = others.map((w) => Buffer.from(` ${w}`)), hits: Hit[] = [];
  let at = 0;
  while (hits.length < MOST && (at = buf.indexOf(mark, at)) >= 0) {
    const from = buf.lastIndexOf(NL, at) + 1, tab = buf.indexOf(9, buf.indexOf(9, from) + 1), end = buf.indexOf(NL, at), to = end < 0 ? buf.length : end;
    // Seulement les colonnes de recherche : le nom affiché ne compte pas.
    if (at < tab) { const head = buf.subarray(from, tab); if (marks.every((m) => head.includes(m))) hits.push(read(buf.toString("utf8", from, to))); }
    at = to;
  }
  return hits;
}

/** Une lettre d'écart, pas plus : sur un demi-million de noms, deux lettres ramènent n'importe quoi. */
const close = (a: string, b: string) => a === b || (a.length >= 5 && !/\d/.test(a) && Math.abs(a.length - b.length) <= 1 && (distance(a, b) <= 1 || sound(a) === sound(b)));
/** Sigles et raccourcis courants. */
const SHORT: [RegExp, string][] = [[/\bresto\b/, "restaurant"], [/\bmc ?do\b/, "mcdonald"], [/\bcaf\b/, "allocations familiales"], [/\bcpam\b/, "assurance maladie"], [/\bpole emploi\b/, "france travail"], [/\bhotel police\b/, "commissariat"]];

/** Plus connu d'abord, à distance égale. */
const FAME: Record<string, number> = { monument: 4, musee: 4, visite: 3, hotel: 4, camping: 4, etat: 3, sante: 4, ecole: 3, spectacle: 3, sport: 3, commerce: 3, restaurant: 2, residence: 1, plage: 2, parc: 1, public: 1, culte: 1, cafe: 0, logement: 0 };
/** Genre dit dans la demande : « hôtel Mercure » n'est pas un restaurant. */
const ASKED: [RegExp, string][] = [[/\bhotel(?! ville| dieu)\b/, "hotel"], [/\bcamping\b/, "camping"], [/\b(?:restaurant|resto|brasserie|pizzeria|creperie)\b/, "restaurant"], [/\b(?:ecole|college|lycee|universite|faculte|fac)\b/, "ecole"], [/\b(?:mairie|prefecture|tribunal|commissariat|gendarmerie|hotel ville|poste)\b/, "etat"], [/\bmusee\b/, "musee"], [/\b(?:clinique|hopital|chu)\b/, "sante"]];

const SIGHT = /^(?:monument|musee|visite)$/;
export type Known = { place: Place; /** Tous les mots sont là, sans faute. */ sure: boolean; /** C'est son nom, sans rien de plus, et le lieu est connu. */ named: boolean };
/** Noms d'usage nantais : l'hôpital où l'on va, pas les bureaux du CHU. */
const USUAL: [RegExp, string[]][] = [
  [/^(?:chu|hopital)(?: hotel dieu)? nantes$|^chu hotel dieu$/, ["Hôtel Dieu Nantes", "Hôpital Nord Laennec Saint-Herblain"]],
  [/^(?:chu|hopital) (?:nord|laennec)(?: nantes)?$/, ["Hôpital Nord Laennec Saint-Herblain"]],
  [/^zenith nantes(?: metropole)?$/, ["Zénith Nantes Métropole"]],
];
export function placesLike(q: string, near: Point, max = 5): Known[] {
  const usual = USUAL.find(([re]) => re.test(words(q).join(" ")))?.[1].flatMap((name) => search(name, near, 1)) ?? [];
  return [...usual, ...search(q, near, max).filter((k) => !usual.some((u) => u.place.label === k.place.label))].slice(0, max);
}
function search(q: string, near: Point, max: number): Known[] {
  const said = SHORT.reduce((t, [re, long]) => t.replace(re, long), words(q).join(" ")).split(" ").filter(Boolean);
  // « hôtel » ou « mairie » tout seuls : il y en a partout, la liste n'aide pas sans un nom ou une ville.
  const own = said.filter((w) => !GENRE_WORDS.has(w) && w.length >= 3 && !/^\d+$/.test(w)).sort((a, b) => b.length - a.length);
  if (!own.length) return [];
  const last = said.at(-1)!, text = said.join(" "), asked = ASKED.find(([re]) => re.test(text))?.[1];
  const fits = (list: string[], w: string, loose: boolean) => list.some((x) => x === w || (w === last && x.startsWith(w)) || (loose && close(w, x)));
  // Un seul mot peut être mal écrit : sinon « Mercure La Baule » donne « La Petite Boule, Mercury ».
  const right = (loose: boolean) => (h: Hit) => said.some((w) => fits(h.said, w, loose)) && said.filter((w) => !fits(h.said, w, false) && !fits(h.townWords, w, false)).every((w, i) => loose && i === 0 && fits(h.said, w, true));
  let hits = scan(own[0]!, said.filter((w) => w !== own[0])).filter(right(false));
  const sure = hits.length > 0;
  // Mal écrit : le début d'un mot suffit à retrouver les noms proches, puis chaque mot est comparé.
  for (const w of sure ? [] : own.filter((w) => w.length >= 4).slice(0, 2)) { hits = scan(w.slice(0, w.length >= 6 ? 4 : 3), []).filter(right(true)); if (hits.length) break; }
  const extras = (h: Hit) => words(h.name).filter((w) => !said.some((x) => w.startsWith(x)) && !h.townWords.includes(w) && (!GENRE_WORDS.has(w) || STREET.has(w))).length;
  const plain = (h: Hit) => { const full = said.filter((w) => !h.townWords.includes(w)); return !extras(h) && full.length > 0 && full.every((w) => words(h.name).includes(w)); };
  const inTown = (h: Hit) => said.some((w) => h.townWords.includes(w));
  const score = (h: Hit) => {
    const name = words(h.name), full = said.filter((w) => !h.townWords.includes(w));
    return (!full.length ? 0 : full.every((w) => name.includes(w)) ? 3 : full.every((w) => h.said.includes(w)) ? 2 : 0) - extras(h) * 0.8 + (plain(h) ? 2 : 0) + (asked ? (h.kind === asked ? 5 : -2) : (FAME[h.kind] ?? 0) * 0.5) + (inTown(h) ? 4 : 0) + (h.famous ? 3 : 0) + (h.famous && SIGHT.test(h.kind) && !asked ? 2 : 0) - (/\bannexe\b/i.test(h.name) ? 4 : 0) - Math.min(8, Math.log2(1 + crowKm(h, near) / 4)) ;
  };
  const kept: Known[] = [];
  for (const { h } of hits.map((h) => ({ h, s: score(h) })).sort((a, b) => b.s - a.s)) {
    const place = placeOf(h);
    if (kept.some((k) => k.place.label === place.label || (norm(k.place.label.split(",")[0]!) === norm(h.name) && crowKm(k.place, h) < 0.5))) continue;
    kept.push({ place, sure, named: sure && h.famous && SIGHT.test(h.kind) && plain(h) });
    if (kept.length === max) break;
  }
  return kept;
}
const placeOf = (h: Hit): Place => ({ label: [h.name, h.street, `${h.town} (${h.dept})`].filter(Boolean).join(", "), lat: h.lat, lon: h.lon, kind: "poi" });
