/**
 * Adresses enregistrées par le passager (domicile, travail, « Maman »), et leurs noms dans une phrase.
 * « de chez moi à la gare » : le nom est remplacé par un repère que le lecteur prend pour un lieu, puis le repère par la vraie adresse.
 */
import type { Place } from "@/lib/address-search";

export type SavedKind = "home" | "work" | "other";
export type SavedPlace = { id: string; kind: SavedKind; name: string; label: string; lon: number; lat: number };
export const MAX_SAVED = 20;

export const asPlace = (s: SavedPlace): Place => ({ label: s.label, lon: s.lon, lat: s.lat, kind: "address" });

/** Sans accent ni majuscule, une lettre pour une lettre : les positions restent celles du texte. */
const fold = (t: string) => Array.from(t.normalize("NFC"), (c) => { const f = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); return f.length === c.length ? f : c; }).join("").replace(/’/g, "'");
const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Noms qui se confondraient avec un jour, une heure ou un vrai lieu dans une phrase. */
const TAKEN = /^(?:domicile|travail|maison|bureau|gare|aeroport|hotel|demain|aujourd'hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|midi|minuit|matin|soir|nuit|depart|arrivee|aller|retour|moi|nous|(?:une?|deux|trois|quatre|cinq|six|sept|huit) (?:personnes?|passagers?|bagages?|valises?))$/;
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.replace(/\s+/g, " ").trim();
  return name.length >= 2 && name.length <= 30 && /\p{L}{2}/u.test(name) && !TAKEN.test(fold(name)) ? name : null;
}

/** Adresses dont le nom commence comme le texte écrit ; toutes si le champ est vide. */
export function savedFor(text: string, saved: readonly SavedPlace[]): SavedPlace[] {
  const q = fold(text.trim()).replace(/^(?:chez|a|au|la|le|l'|mon|ma)\s+/, "");
  if (!q) return [...saved];
  const names = (s: SavedPlace) => [s.name, ...(s.kind === "home" ? ["maison", "moi", "chez moi"] : s.kind === "work" ? ["bureau", "boulot"] : [])];
  return saved.filter((s) => names(s).some((n) => fold(n).split(" ").some((_, i, w) => w.slice(i).join(" ").startsWith(q))));
}

const MARK = "Kerlieu";
const mark = (i: number) => MARK + String.fromCharCode(97 + i);
const NO_HOME = mark(24), NO_WORK = mark(25);
/** Mots toujours clairs : « chez moi ». */
const HOME = "chez (?:moi|nous)|(?:mon|notre) (?:domicile|adresse|appartement)|(?:ma|notre) maison", WORK = "(?:mon|notre) (?:lieu de )?(?:travail|bureau|boulot)";
/** Mots qui peuvent désigner autre chose : « la maison de retraite », « le bureau de poste ». Compris seulement si l'adresse existe. */
const HOME_LOOSE = "la maison|domicile", WORK_LOOSE = "le (?:travail|bureau|boulot)|(?:travail|bureau|boulot)";
/** « chez moi, 12 rue Exemple » : l'adresse est donnée, elle passe avant celle enregistrée. */
const GIVEN = "(?! ?[,:]? ?(?:est |c'est )?(?:au |le )?\\d{1,4}(?: ?(?:bis|ter))?,? (?:rue|avenue|boulevard|place|quai|chemin|allee|route|impasse|square|cours|passage)\\b)";
const END = "(?![\\p{L}\\d'-])", ALONE = "(?! (?:de |du |des |d')(?!(?:la |l')?(?:gare|aeroport)\\b))";

/** Texte où chaque nom d'adresse enregistrée est remplacé par un repère. */
export function markSaved(text: string, saved: readonly SavedPlace[]): string {
  const at = (k: SavedKind) => saved.findIndex((s) => s.kind === k), home = at("home"), work = at("work");
  const names: [string, string][] = saved.flatMap((s, i): [string, string][] => (s.kind === "other" ? [[`${escape(fold(s.name))}${END}${ALONE}`, mark(i)]] : [])).sort((a, b) => b[0].length - a[0].length);
  const rules: [string, string][] = [
    [`(?:${HOME})${END}${GIVEN}`, home < 0 ? NO_HOME : mark(home)], [`(?:${WORK})${END}${GIVEN}`, work < 0 ? NO_WORK : mark(work)], ...names,
    ...(home < 0 ? [] : [[`(?:${HOME_LOOSE})${END}${ALONE}${GIVEN}`, mark(home)] as [string, string]]), ...(work < 0 ? [] : [[`(?:${WORK_LOOSE})${END}${ALONE}${GIVEN}`, mark(work)] as [string, string]]),
  ];
  let out = text.normalize("NFC");
  for (const [name, token] of rules) {
    const re = new RegExp(`(?<![\\p{L}\\d'-])(au |aux |du |des |d')?((?:(?:la|le|les|ma|mon|mes|notre|nos|chez) |l')*)(?:${name})`, "gu");
    let next = "", from = 0;
    for (const m of fold(out).matchAll(re)) {
      const before = out.slice(from, m.index), all = next + before;
      const said = m[1]?.trim(), link = !said ? (/chez /.test(m[0]) && all.trim() && !/(?:\bde|\bdepuis|\bjusqu['’](?:à|a)|(?:^|\s)[àa]|\bvers|\bpour|\bentre|\bet|[,.;:])\s*$/iu.test(all) ? "à " : "") : said.startsWith("a") ? "à " : "de ";
      next = all + link + token; from = m.index + m[0].length;
    }
    out = next + out.slice(from);
  }
  return out;
}

/** Ce que désigne un lieu entendu : une adresse enregistrée, une adresse qui manque, ou le texte tel quel. */
export function unmark(heard: string, saved: readonly SavedPlace[]): { place: Place } | { missing: "home" | "work" } | { text: string } {
  const only = new RegExp(`^(?:de |à )?${MARK}([a-z])$`, "iu").exec(heard.trim());
  if (only) {
    const i = only[1]!.toLowerCase().charCodeAt(0) - 97, s = saved[i];
    return s ? { place: asPlace(s) } : { missing: i === 25 ? "work" : "home" };
  }
  return { text: heard.replace(new RegExp(`${MARK}([a-z])`, "giu"), (_, c: string) => saved[c.toLowerCase().charCodeAt(0) - 97]?.label ?? "") };
}
