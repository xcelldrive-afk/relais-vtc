/**
 * Français parlé → écrit : « dix-huit heures trente » = « 18h30 », « huit heures moins le quart » = « 7h45 », « premier janvier » = « 1 janvier ».
 * Un nombre n'est converti que si le mot voisin dit ce qu'il compte : « rue des Deux Ponts » ne change pas.
 */
import { DESTINATIONS } from "./hubs";
import { CITIES, placeSlug } from "./territories";

const SMALL = ["zero", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const TENS: Record<string, number> = { vingt: 20, trente: 30, quarante: 40, cinquante: 50 };
const UNIT = "(?:une?|deux|trois|quatre|cinq|six|sept|huit|neuf)";
const WORD = `(?:(?:vingt|trente|quarante|cinquante)(?:(?:[- ]et)?[- ]${UNIT}(?![\\p{L}-]))?|dix[- ](?:sept|huit|neuf)|onze|douze|treize|quatorze|quinze|seize|dix|${UNIT})`;
const START = "(?<![\\p{L}\\d'’-])", END = "(?![\\p{L}\\d-])";
const MONTH = "(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)";
const STREET = "(?:(?:bis|ter),? )?,? ?(?:rue|avenue|boulevard|place|quai|chemin|all[ée]e|route|impasse|square|cours|passage)";
const COUNTED = "(?:personnes?|passagers?|adultes?|enfants?|b[ée]b[ée]s?|valises?|bagages?|sacs?|grosses?|gros|grandes?|petites?|petits?|jours?|euros?)";
const re = (source: string) => new RegExp(source, "giu");
const pad = (n: number) => String(n).padStart(2, "0");

/** « dix-huit », « 18 », « vingt et une » → nombre ; sinon `null`. */
export function spokenNumber(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/é/g, "e").replace(/\s+/g, "-").replace(/-et-/, "-").replace(/une$/, "un");
  if (/^\d{1,3}$/.test(t)) return Number(t);
  const i = SMALL.indexOf(t);
  if (i >= 0) return i;
  const [ten, unit] = t.split("-"), base = TENS[ten ?? ""];
  if (!base) return null;
  const u = unit === undefined ? 0 : SMALL.indexOf(unit);
  return u >= 0 && u < 10 && t.split("-").length <= 2 ? base + u : null;
}
const digits = (w: string) => String(spokenNumber(w) ?? w);

export function writeSpoken(text: string): string {
  return text
    .replace(re(`${START}(?:euh+|heu+|hum+|hein|ben|bah)${END},?[ ]*`), "")
    .replace(re(`${START}dans (?:une )?demi[- ]heure${END}`), "dans 30 minutes")
    .replace(re(`${START}dans (?:un )?quart d['’]heure${END}`), "dans 15 minutes")
    .replace(re(`${START}dans trois[- ]quarts d['’]heure${END}`), "dans 45 minutes")
    .replace(re(`${START}(${WORD}) ?(heures?|h)${END}`), (_, w: string) => `${digits(w)}h`)
    .replace(re(`${START}(\\d{1,2}) ?(?:heures?|h)${END}`), "$1h")
    .replace(re(`${START}(\\d{1,2}h|midi|minuit) (${WORD})${END}(?! ${COUNTED}${END})(?! ?(?:h|heures?)${END})`), (all, h: string, w: string) => {
      const n = spokenNumber(w)!;
      // « 8 heures deux… » compte plutôt des personnes que des minutes.
      return n === 5 || n >= 10 ? `${clock(h)}h${pad(n)}` : all;
    })
    .replace(re(`${START}(\\d{1,2}h|midi|minuit) ?([0-5]\\d)${END}(?! ${COUNTED}${END})`), (_, h: string, m: string) => `${clock(h)}h${m}`)
    .replace(re(`${START}(\\d{1,2}h|midi|minuit),? (?:et )?(demie?|quart|trois[- ]quarts)${END}`), (_, h: string, p: string) => `${clock(h)}h${/^d/i.test(p) ? 30 : /^q/i.test(p) ? 15 : 45}`)
    .replace(re(`${START}(\\d{1,2}h|midi|minuit) moins (le quart|quart|${WORD}|\\d{1,2})${END}`), (all, h: string, p: string) => {
      const less = /quart/i.test(p) ? 15 : spokenNumber(p)!;
      return less > 0 && less < 60 ? `${(clock(h) + 23) % 24}h${pad(60 - less)}` : all;
    })
    .replace(re(`(\\dh(?:\\d\\d)?) (?:pile|pr[ée]cises?|tapantes?)${END}`), "$1")
    .replace(re(`${START}(?:vers les|sur les coups de|aux alentours de|aux environs de|autour de) (?=\\d|midi|minuit)`), "vers ")
    .replace(re(`${START}premier (?=${MONTH}${END})`), "1 ")
    .replace(re(`${START}(${WORD}) (?=${MONTH}${END})`), (_, w: string) => `${digits(w)} `)
    .replace(re(`${START}(${WORD}) (?=jours?${END})`), (_, w: string) => `${digits(w)} `)
    .replace(re(`${START}(${WORD})(?= ${STREET}${END}|,? ${STREET}${END})`), (all, w: string) => (/^une?$/i.test(w) ? all : digits(w)));
}
const clock = (h: string) => (/^midi$/i.test(h) ? 12 : /^minuit$/i.test(h) ? 0 : parseInt(h, 10));

const KNOWN = new Set([...CITIES, ...DESTINATIONS].map((c) => c.slug));
const known = (words: string[]) => /^(?:gare|a[ée]roport)$/i.test(words[0]!) || KNOWN.has(placeSlug(words.join(" ")));
const PART_OF_PLACE = /^(?:h[ôo]tel|restaurant|caf[ée]|camping|clinique|h[ôo]pital|ch[âa]teau|rue|avenue|boulevard|place|quai|chemin|all[ée]e|route|impasse|square|cours|parc|stade|z[ée]nith|centre|mus[ée]e|th[ée][âa]tre|[àa]|de|du|des|la|le|les|\d+)$/i;
const SUFFIX = /^(?:Atlantique|Sud|Nord|Est|Ouest|Centre|Montparnasse|Océan|Plage)$/;
/** « Nantes La Baule », « gare de Nantes Pornic » : deux lieux dits à la suite, en fin de phrase. L'un des deux au moins est une ville connue. */
export function twoPlaces(text: string): [string, string] | null {
  const all = text.replace(/[ ,]*(?:s['’]il vous pla[iî]t|svp|merci)?[ .,!]*$/i, "").replace(/,? (?:en )?aller[- ](?:retour|simple)$/i, "").trim().split(/\s+/);
  for (let i = 0; i < all.length - 1; i++) {
    // « Hôtel Oceania Nantes », « rue Crébillon Nantes » : un seul lieu, le mot d'avant en fait partie.
    const before = all[i - 1];
    if (before && !/^aller-retour$/i.test(before) && (/^[A-ZÀ-Ý]/.test(before) || PART_OF_PLACE.test(before))) continue;
    const pair = splitTwo(all.slice(i));
    if (pair && pair.some(known)) return pair.map((g) => { const t = g.join(" "); return t[0]!.toUpperCase() + t.slice(1); }) as [string, string];
  }
  return null;
}
function splitTwo(words: string[]): [string[], string[]] | null {
  // Tout en minuscules : seulement si les deux villes sont connues.
  if (words.every((w) => w === w.toLowerCase())) {
    for (let i = 1; i < words.length; i++) if (KNOWN.has(placeSlug(words.slice(0, i).join(" "))) && KNOWN.has(placeSlug(words.slice(i).join(" ")))) return [words.slice(0, i), words.slice(i)];
    return null;
  }
  const groups: string[][] = [], lead = /^(?:gare|a[ée]roport)$/i.test(words[0]!);
  let open = false; // le mot suivant continue le lieu en cours
  for (const [i, w] of words.entries()) {
    const joins = /^(?:de|du|des|d['’].*|en|sur|sous|lès)$/.test(w);
    if (joins && !groups.length) return null;
    if (!joins && !(lead && i === 0) && !/^(?:[lLdD]['’])?[A-ZÀ-Ý][\p{L}'’-]*$/u.test(w)) return null;
    if (groups.length && (open || joins || SUFFIX.test(w))) groups.at(-1)!.push(w); else groups.push([w]);
    open = joins || (lead && i === 0) || /^(?:La|Le|Les|Saint|Sainte)$/.test(w);
  }
  return groups.length === 2 && !open ? (groups as [string[], string[]]) : null;
}
