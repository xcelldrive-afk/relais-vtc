/**
 * Lecture d'une demande écrite en français, sans aucun service extérieur : dates, heures, lieux, passagers, bagages, vol, téléphone.
 * Prudente par choix : ce qui n'est pas compris reste vide, et tout ce qui engage la course est marqué « à vérifier ».
 * Rien sur la santé n'est relevé, et le message n'est jamais recopié dans les notes.
 */
import { normalizeDraft, type DraftField, type RawDraft, type RideDraft } from "./intake";
import { toParisLocal } from "./paris-time";
import { twoPlaces, writeSpoken } from "./spoken";

/** Note laissée quand le retour ne peut pas être rempli : le chauffeur le voit. */
export const RETURN_NOTE = "Un retour est aussi demandé dans le message.";
const CUT = "¦"; // remplace ce qui est déjà lu : arrête un nom de lieu
const NUMBERS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };
const NUM = "(\\d{1,2}|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)";
const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MONTHS: [string, number][] = [["janvier", 1], ["janv", 1], ["fevrier", 2], ["fevr", 2], ["mars", 3], ["avril", 4], ["avr", 4], ["mai", 5], ["juin", 6], ["juillet", 7], ["juil", 7], ["aout", 8], ["septembre", 9], ["sept", 9], ["octobre", 10], ["oct", 10], ["novembre", 11], ["nov", 11], ["decembre", 12], ["dec", 12]];
const PLACE = "(?:aeroport|gare|hotel|rue|avenue|av|boulevard|bd|place|quai|chemin|allee|route|impasse|square|cours|zenith|chateau|centre|parking|cite|clinique|hopital|chu|restaurant|camping|parc|port|stade|mairie|residence|domaine|zone|zac|musee|theatre|palais|universite|lycee|terminal|embarcadere|eglise|basilique|cathedrale|casino|hangar|cinema|salle|college|ecole|marche|maison|mas|abbaye|manoir|golf|plage|ile)";
const AIRLINES = "AF|U2|V7|TO|FR|BA|LH|KL|IB|VY|HV|EK|QR|TK|LX|SN|TP|AZ|EI|W6|AT|TU|AH|BJ|OS|SK|DY|WF|A5|T7|XK|SS|TX|BF|DL|UA|AA|AC|TS";

const count = (s: string) => NUMBERS[s] ?? Number(s);
/** Minuscules sans accents, même longueur : les positions restent valables dans le texte d'origine. */
const plain = (s: string) => Array.from({ length: s.length }, (_, i) => { const c = s[i]!.normalize("NFD")[0]!.toLowerCase(); return c.length === 1 ? (c === "’" ? "'" : c) : s[i]!; }).join("");

class Reader {
  raw: string;
  low: string;
  /** Texte tout en minuscules : les noms de ville n'ont pas leur majuscule. */
  loose = false;
  constructor(text: string) {
    this.raw = text.replace(/\r/g, "").replace(/[\t\u00a0\u202f]/g, " ").replace(/¦/g, " ");
    this.low = plain(this.raw);
  }
  /** Lit puis retire du texte. */
  take(re: RegExp): RegExpExecArray | null {
    const m = re.exec(this.low);
    if (m) this.cut(m.index, m[0].length);
    return m;
  }
  cut(at: number, length: number) {
    const hole = CUT.repeat(length);
    this.raw = this.raw.slice(0, at) + hole + this.raw.slice(at + length);
    this.low = this.low.slice(0, at) + hole + this.low.slice(at + length);
  }
}

const pad = (n: number) => String(n).padStart(2, "0");
type Day = { y: number; m: number; d: number };
const addDays = (t: Day, n: number): Day => { const x = new Date(Date.UTC(t.y, t.m - 1, t.d + n)); return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() }; };
const iso = (t: Day) => `${t.y}-${pad(t.m)}-${pad(t.d)}`;

function readDay(r: Reader, today: Day): Day | null {
  const future = (d: number, m: number): Day => (iso({ y: today.y, m, d }) < iso(today) ? { y: today.y + 1, m, d } : { y: today.y, m, d });
  const lead = `(?:pour |le |du |ce |${DAYS.join(" |")} |,\\s*)*`;
  const weekday = (t: Day) => new Date(Date.UTC(t.y, t.m - 1, t.d)).getUTCDay();
  let day: Day | null = null;
  // « mardi de la semaine prochaine », « mardi en huit », « dans 3 jours » : jamais le mardi le plus proche.
  const next = /\bsemaine prochaine\b/.test(r.low) ? r.take(new RegExp(`\\b(?:pour |le )*(${DAYS.join("|")})\\b`)) : null;
  if (next) { r.take(/\b(?:de )?(?:la )?semaine prochaine\b/); return addDays(today, 7 - ((weekday(today) + 6) % 7) + ((DAYS.indexOf(next[1]!) + 6) % 7)); }
  const eight = r.take(new RegExp(`\\b(?:pour |le )*(${DAYS.join("|")}) en huit\\b`));
  if (eight) return addDays(today, ((DAYS.indexOf(eight[1]!) - weekday(today) + 7) % 7 || 7) + 7);
  const later = r.take(/\bdans (\d{1,2}) jours?\b/);
  if (later) return addDays(today, later[1] === "15" ? 14 : +later[1]!);
  let m = r.take(new RegExp(`\\b${lead}(\\d{1,2})(?:er)? (${MONTHS.map(([n]) => n).join("|")})\\b\\.?(?: (20\\d{2}))?`));
  if (m) { const month = MONTHS.find(([n]) => n === m![2])![1]; day = m[3] ? { y: +m[3], m: month, d: +m[1]! } : future(+m[1]!, month); }
  if (!day && (m = r.take(new RegExp(`\\b${lead}(\\d{1,2})[/.](\\d{1,2})(?:[/.](20\\d{2}|\\d{2}))?\\b(?!\\s?(?:€|euros?))`))) && +m[1]! <= 31 && +m[2]! >= 1 && +m[2]! <= 12)
    day = m[3] ? { y: m[3].length === 2 ? 2000 + +m[3] : +m[3], m: +m[2]!, d: +m[1]! } : future(+m[1]!, +m[2]!);
  if (!day && r.take(/\b(?:pour )?apres[- ]demain\b/)) day = addDays(today, 2);
  if (!day && r.take(/\b(?:pour |des )?demain\b/)) day = addDays(today, 1);
  if (!day && r.take(/\b(?:pour )?aujourd'?hui\b/)) day = today;
  if (!day && (m = r.take(new RegExp(`\\b(?:pour |le |ce )*(${DAYS.join("|")})(?: (prochain))?(?: (\\d{1,2})\\b(?!\\s*(?:h|:|heure)))?`)))) {
    const ahead = (DAYS.indexOf(m[1]!) - new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay() + 7) % 7;
    // « mardi prochain » dit un lundi : sinon on dirait « demain ».
    day = addDays(today, m[2] && ahead === 1 ? 8 : ahead || 7);
    // « samedi 9 » : le quantième prime, au premier mois où il tombe ce jour-là.
    if (m[3]) for (let i = ahead; i < 370; i += 7) { const t = addDays(today, i); if (t.d === +m[3]) { day = t; break; } }
  }
  if (!day && (m = r.take(/\b(?:pour )?le (\d{1,2})\b(?!\s*(?:h|:|heure|rue|avenue|boulevard|bis|place|quai))/)) && +m[1]! >= 1 && +m[1]! <= 31)
    for (let i = 0; i < 62; i++) { const t = addDays(today, i); if (t.d === +m[1]!) { day = t; break; } }
  if (!day && /\b(?:ce soir|ce matin|cet apres[- ]midi|cette nuit|ce midi)\b/.test(r.low)) day = today;
  return day;
}

type Clock = { h: number; mi: number; role: "pickup" | "landing" | "takeoff" | "deadline" };
function readClocks(r: Reader): Clock[] {
  const found: Clock[] = [];
  const re = /(?:\b(?:pour|a|vers|des|avant)\s+|(?<=^|[\s,(]))(?:(\d{1,2})\s?(?:h(?:eures?)?|:)(?:\s?([0-5]\d))?(?!\d|\s\d{2}\b)|(midi|minuit)(?: et (demie?|quart))?)(?:\s+(?:du |de l')?(matin|soir|apres[- ]midi))?/g;
  const evening = /\b(?:ce|demain|\w+di) soir\b|¦ ?soir\b/.test(r.low), afternoon = /\bapres[- ]midi\b/.test(r.low);
  for (const m of r.low.matchAll(re)) {
    let h = m[3] ? (m[3] === "midi" ? 12 : 0) : +m[1]!;
    const mi = m[3] ? (m[4]?.startsWith("demi") ? 30 : m[4] ? 15 : 0) : +(m[2] ?? 0);
    if (h > 23) continue;
    const before = r.low.slice(Math.max(0, m.index - 45), m.index).split(/[.;!?\n]/).at(-1)!;
    const after = r.low.slice(m.index + m[0].length, m.index + m[0].length + 14);
    if (/\b(?:pendant|duree|dure|environ|reste[rz]?|attendre)\s*$/.test(before) || /^\s*(?:d'attente|de route|de trajet|environ de)/.test(after)) continue;
    const part = m[5] ?? (evening ? "soir" : afternoon ? "apres-midi" : "");
    if (h >= 1 && h < 12 && !m[3] && (part === "soir" ? h >= 4 : part.startsWith("apres"))) h += 12;
    const role = /^avant\b/.test(m[0].trim()) ? "deadline" : /\b(?:dois|devons|doit|doivent|faut|voudrai[ts]|voudrions|veux) (?:y )?(?:etre|arriver)\b[^,]*$/.test(before) ? "deadline" : /\b(?:atterri\w*|arriv\w*)\b[^,]*$/.test(before) ? "landing" : /\b(?:decoll\w*|vol|avion|embarqu\w*|train|tgv)\b[^,]*$/.test(before) ? "takeoff" : "pickup";
    found.push({ h, mi, role });
    r.cut(m.index, m[0].length);
  }
  return found;
}

const NOT_A_PLACE = /^(?:bonjour|bonsoir|salut|merci|je|j'|il|elle|on|est|pour|besoin|et|une?|deux|trois|quatre|cinq|six|sept|huit|mon|ma|mes|notre|nos|votre|chez|moi|nous|vous|ce|cette|cet|ces|partir|aller|faire|reserver|prendre|avoir|etre|taxi|vtc|voiture|chauffeur|course|trajet|preference|bonne|temps|peu|pres|cote|plus|bord|l'avance|l'heure|l'aide|la suite|tout|personnes?|passagers?|bagages?|valises?|le matin|le soir|demain|matin|soir|que|quoi|quelle?|lui|elle|eux|midi|minuit|\d)\b/;

/** Nom de lieu depuis `at` : s'arrête à la ponctuation, à ce qui est déjà lu, ou à une suite de phrase. */
function placeAt(r: Reader, at: number): { text: string; end: number } | null {
  const stop = /^(?:¦|\n|[;!?()]|\.(?=\s|$)|,(?!\s*(?:\d{5}\b|[A-ZÀ-Ý]))|\s(?:->|=>|→|-|–|\/)\s|\s(?:a|au|aux|vers|jusqu'?a?u?|pour|direction|avec|nous|on|je|j'ai|il|elle|est-ce|svp|s'il|merci|et|puis|dans|en|possible|depuis|c'est|cela|combien|quel|sans|car|mon|ma|mes|notre|chercher|arrivee|destination|pars|partons|rejoindre|aller|jusque|entre|s'il vous plait)(?=[\s,.!?']|$))/;
  const tail = r.raw.slice(at, at + 200), low = r.low.slice(at, at + 200);
  let end = tail.length;
  // La majuscule après une virgule se lit dans le texte d'origine, les mots de liaison dans le texte sans accents.
  for (let i = 0; i < tail.length; i++) {
    const rest = /[,]/.test(tail[i]!) ? tail.slice(i) : low.slice(i);
    if (i > 0 && stop.test(rest)) { end = i; break; }
    if (i === 0 && /[¦\n;!?]/.test(tail[0]!)) return null;
  }
  const article = /^\s*(?:(?:la|le|les)\s+|l['’]\s*)/;
  const text = tail.slice(0, end).replace(r.loose && !new RegExp(`${article.source}${PLACE}\\b`).test(low) ? /^\s+/ : article, "").replace(/[\s,.:]+$/, "").trim();
  if (text.length < 3 || text.length > 160) return null;
  const p = plain(text);
  const looks = /^\d{1,4}\s?(?:bis|ter|[a-d])?,?\s+[a-z]/.test(p) && !/^\d+\s+(?:personnes?|passagers?|adultes?|enfants?|valises?|bagages?|pers|pax|jours?|minutes?|euros?|ans)\b/.test(p)
    || new RegExp(`^(?:${PLACE}|st|ste|saint|sainte)\\b`).test(p) || (/^[A-ZÀ-Ý]/.test(text) && !/^(?:Bonjour|Bonsoir|Merci|Monsieur|Madame|Je|J|On|Il|Elle|Nous|Vous|Pouvez|Pourriez|Est-ce|Besoin|All[oô]|Demain|Une?|Mon|Ma|Mr|Mme|Salut|Cordialement|SVP)\b/.test(text))
    || (r.loose && /^[a-z]/.test(p) && !NOT_A_PLACE.test(p));
  return looks ? { text: text[0]!.toUpperCase() + text.slice(1), end: at + end } : null;
}

function firstPlace(r: Reader, re: RegExp, ok: (index: number) => boolean = () => true): { text: string; start: number; end: number } | null {
  for (const m of r.low.matchAll(re)) {
    if (!ok(m.index)) continue;
    const start = m.index + m[0].length, p = placeAt(r, start);
    if (p) return { ...p, start: m.index };
  }
  return null;
}

/** « Départ : … » : toute la ligne est l'adresse, compléments compris (« Gare de Nantes, accès nord »). */
function labelled(r: Reader, re: RegExp): { text: string; start: number; end: number } | null {
  for (const m of r.low.matchAll(re)) {
    const start = m.index + m[0].length, text = r.raw.slice(start, start + 160).split(/[¦\n;]/)[0]!.replace(/[\s,.]+$/, "").trim();
    if (text.length >= 3 && /\p{L}/u.test(text)) return { text: text[0]!.toUpperCase() + text.slice(1), start: m.index, end: start + text.length };
  }
  return null;
}

function readPlaces(r: Reader): { from: string | null; to: string | null } {
  type P = ReturnType<typeof firstPlace>;
  let from: P = labelled(r, /(?:^|\n|¦)\s*(?:adresse (?:de )?)?(?:depart|prise en charge|de|lieu de prise en charge)\s*:\s*/g);
  let to: P = labelled(r, /(?:^|\n|¦)\s*(?:adresse (?:d')?)?(?:arrivee|destination|depose|a|vers)\s*:\s*/g);
  if (!from && !to) {
    // « Gare de Nantes -> La Baule »
    const arrow = /\s*(?:->|=>|→)\s*|\s\/\s/.exec(r.low);
    if (arrow) {
      const line = Math.max(r.low.lastIndexOf("\n", arrow.index), r.low.lastIndexOf(CUT, arrow.index), r.low.lastIndexOf(":", arrow.index)) + 1;
      const lead = /^\s*(?:(?:trajet|course|transfert|de|du)\s+)*/.exec(r.low.slice(line, arrow.index))![0].length;
      const a = placeAt(r, line + lead), b = placeAt(r, arrow.index + arrow[0].length);
      return { from: a?.text ?? null, to: b?.text ?? null };
    }
  }
  const between = firstPlace(r, /\bentre\s+/g), and = between && /^\s+et\s+/.exec(r.low.slice(between.end));
  if (between && and) { const b = placeAt(r, between.end + and[0].length); if (b) return { from: between.text, to: b.text }; }
  // « l'aéroport de Nantes », « rue de Strasbourg » : ce « de » appartient au nom du lieu, pas au départ.
  const insidePlace = (i: number) => new RegExp(`\\b${PLACE}\\b[^¦,.;\\n]*$`).test(r.low.slice(Math.max(0, i - 40), i).split(/\s(?:a|au|aux|vers|pour|depuis|jusqu'a)\s/).at(-1)!);
  // « 12 rue de Strasbourg à Nantes » : la ville fait partie de l'adresse. Une gare ou un aéroport la porte déjà dans son nom.
  const withCity = (p: P): P => {
    if (!p || !new RegExp(`^(?:\\d|(?!gare|aeroport)${PLACE}\\b)`).test(plain(p.text))) return null;
    const link = /^,?\s+a\s+/.exec(r.low.slice(p.end)), city = link && placeAt(r, p.end + link[0].length);
    return city && !new RegExp(`^(?:\\d|${PLACE}\\b)`).test(plain(city.text)) ? { text: `${p.text} à ${city.text}`, start: p.start, end: city.end } : null;
  };
  from ??= firstPlace(r, /\b(?:au depart de|en partant de|partant de|depart de|depart du|depart|depuis|de chez)\s+(?:(?:moi|nous),?\s+)?(?:du |de |au )?/g);
  // « Mon avion arrive à Nantes, j'habite à Carquefou » : on part de l'aéroport, on rentre chez soi.
  const landing = /\b(?:atterri\w*|arriv(?:e|ons|ent|erai|era)|rentr(?:e|ons|er))\b/.test(r.low);
  let said: P = null; // départ annoncé par un verbe : la ville qui suit n'est jamais l'arrivée
  if (!from) said = firstPlace(r, /\b(?:cherche[rz]|prendre|prenez|recuper\w*|prise en charge|rendez-vous|rdv)\b[^.;\n]{0,45}?[\s¦](?:a|au|aux|devant)\s+/g)
    ?? firstPlace(r, /\b(?:pars|part|partons|partir|partirai|partira|partirons|viens|venons)\s+(?:de chez (?:moi|nous),?\s+(?:au |a )?|de |du |d')/g)
    ?? firstPlace(r, /\b(?:suis|sommes|serai|serons|on est|on sera)\s+(?:actuellement |deja )?(?:a|au|aux)\s+/g)
    ?? (landing ? null : firstPlace(r, /\bhabit(?:e|ons)\s+(?:a|au|aux)\s+/g));
  from ??= said;
  from ??= firstPlace(r, /(?:^|[\s¦])(?:(?:de|du|des)\s+|d'\s*)(?=\S)/g, (i) => !insidePlace(i));
  const findTo = (start: P): P => {
    const free = (i: number) => !start || i < start.start || i >= start.end;
    return firstPlace(r, /\b(?:a destination de|destination|direction|jusqu'a|jusqu'au|jusqu'aux|(?:vais|va|allons|aller|rendre|emmen\w*|amen\w*|condui\w*|depos\w*|retourner|rentrer?)\b[^¦.;\n]{0,15}?\s(?:a|au|aux|sur|vers))\s+/g, free)
      ?? firstPlace(r, /\b(?:rejoindre|arrivee)\s+(?:a |au |aux )?/g, free)
      ?? (landing ? firstPlace(r, /\bhabit(?:e|ons)\s+(?:a|au|aux)\s+/g, free) : null)
      ?? firstPlace(r, /(?:^|[\s¦])vers\s+/g, free);
  };
  const lastTo = (start: P): P => {
    const free = (i: number) => !start || i < start.start || i >= start.end;
    return firstPlace(r, /(?:^|[\s¦])(?:pour|a|au|aux)\s+/g, (i) => free(i) && (!start || i >= start.end)) ?? firstPlace(r, /(?:^|[\s¦])(?:pour|a|au|aux)\s+/g, free);
  };
  const wide = withCity(from), wideTo = wide && !to ? findTo(wide) ?? lastTo(wide) : null;
  if (wide && (to || wideTo || said)) { from = wide; to ??= wideTo; }
  else to ??= findTo(from);
  // Départ sans mot de liaison : « Aéroport de Nantes vers… », « lundi 14h gare sud Nantes, direction… », « chez moi 8 allée… ».
  const dest = withCity(to) ?? to;
  if (!from && dest) from = firstPlace(r, new RegExp(`(?:^|\\n|¦|chez moi|transfert|trajet|course|[\\s¦](?:a|au|aux))\\s*(?=(?:la |l'|le )?${PLACE}\\b|\\d{1,4}\\s?(?:bis|ter)?,? ${PLACE}\\b)`, "g"), (i) => i < dest.start || i >= dest.end);
  // « … quatre valises, gare de Nantes à Pornichet » : gardé seulement si une arrivée suit.
  if (!from && !to) { const bare = firstPlace(r, new RegExp(`(?:^|\\n|¦)\\s*(?=${PLACE}\\b)`, "g")), then = bare && lastTo(bare); if (then && then.start >= bare!.end) { from = bare; to = then; } }
  if (!from && dest && landing) from = firstPlace(r, /\b(?:atterri\w*|arriv(?:e|ons|ent|erai|era))\b[^.;\n]{0,40}?[\s¦](?:a|au|aux)\s+/g, (i) => i < dest.start || i >= dest.end);
  if (!to && !(wide && said)) to = lastTo(from);
  to = withCity(to) ?? to;
  return { from: from?.text ?? null, to: to?.text ?? null };
}

function readName(r: Reader): string | undefined {
  const word = "[A-ZÀ-Ý][\\p{L}'’-]+";
  const m = new RegExp(`(?:[Jj]e m['’]appelle|[Mm]on nom est|[Aa]u nom de|[Nn]om\\s*:|[Cc]lient\\s*:|\\bM\\.|\\bMr\\.?|\\bMme|\\b[Mm]onsieur|\\b[Mm]adame)\\s+((?:(?:M\\.|Mr|Mme|Monsieur|Madame)\\s+)?${word}(?: ${word}){0,2})`, "u").exec(r.raw);
  if (m) return m[1]!.replace(/^(?:M\.|Mr|Mme|Monsieur|Madame)\s+/, "");
  const lines = r.raw.replace(/¦+/g, " ").split("\n").map((l) => l.trim().replace(/[,.]$/, "")).filter(Boolean);
  const last = lines.at(-1) ?? "";
  if (lines.length > 1 && new RegExp(`^${word}(?: ${word}){0,2}$`, "u").test(last) && !/^(?:Merci|Cordialement|Bonjour|Bonne|Bien|Cdlt|Svp|Nantes)/i.test(last)) return last;
  return undefined;
}

/** Brouillon tiré d'un message écrit. `isRideRequest` est faux si rien n'évoque une course. */
export function readRideText(text: string, now: Date): RideDraft {
  const r = new Reader(writeSpoken(text.slice(0, 4000)));
  const local = toParisLocal(now), today: Day = { y: +local.slice(0, 4), m: +local.slice(5, 7), d: +local.slice(8, 10) };
  const asked = /\b(?:chauffeur|taxi|vtc|course|transfert|trajet|chercher|recuperer|reserv\w+|emmener|amener|deposer|conduire|aeroport|gare|prise en charge|depart|navette)\b/.test(r.low);
  const raw: RawDraft = { isRideRequest: true };
  const notes: string[] = [];

  r.take(/[\w.+-]+@[\w-]+\.[\w.]+/);
  const phone = r.take(/(?:\+33|0033|\b0)\s?(?:\(0\)\s?)?[1-9](?:[\s.-]?\d{2}){4}\b|\+\d{1,3}(?:[\s.-]?\d{2,4}){3,5}\b/);
  let signed: string | undefined;
  if (phone) {
    raw.clientPhone = phone[0].replace("(0)", "");
    // « … Claire 06 12… » : le nom écrit seul juste avant le numéro.
    const before = r.raw.slice(Math.max(0, phone.index - 60), phone.index);
    const m = /(?:^|[.!?\n]\s*)([A-ZÀ-Ý][\p{L}'’-]+(?: [A-ZÀ-Ý][\p{L}'’-]+){0,2})[\s,:-]*$/u.exec(before);
    if (m && (m.index > 0 || phone.index <= 60) && !/^(?:Mon|Tel|Tél|Téléphone|Numéro|Merci|Portable|Mobile|Contact|Cordialement|Svp|Cdlt)\b/i.test(m[1]!)) signed = m[1];
  }
  const flight = /\bvol\s*(?:n°|numero|no)?\s*:?\s*([a-z]{2}|[a-z]\d|\d[a-z])\s?(\d{2,4})\b/.exec(r.low) ?? new RegExp(`\\b(${AIRLINES})\\s?(\\d{3,4})\\b`).exec(r.raw);
  if (flight) { raw.flightNumber = `${flight[1]!.toUpperCase()} ${flight[2]}`; const at = flight.index + flight[0].search(/\S+\s?\d{2,4}$/); r.cut(Math.max(flight.index, at), flight.index + flight[0].length - Math.max(flight.index, at)); }
  const train = r.take(/\b(?:train|tgv|ter|ouigo|intercites?)\s*(?:n°|numero|no)?\s*:?\s*(\d{4,6})\b/);
  if (train) raw.trainNumber = train[1];

  // Âges, passagers et bagages d'abord : leurs nombres ne sont ni des dates ni des adresses.
  const ages: number[] = [];
  if (/\b(?:bebe|enfant|fils|fille|petit|garcon)/.test(r.low)) {
    for (let m; (m = r.take(/\b(?:de |a )?(\d{1,2})(?:\s?ans)?(?:,? (?:et |& )?(\d{1,2}))? ans\b/)); ) for (const a of [m[1], m[2]]) if (a && +a < 18) ages.push(+a);
    for (let m; (m = r.take(/\b(?:de |a )?(\d{1,2}) mois\b/)); ) ages.push(Math.floor(+m[1]! / 12));
  }
  const sum = (words: string) => { let n = 0, seen = false; for (let m; (m = r.take(new RegExp(`\\b(?:pour |avec |a |et |dont )?${NUM}\\s+(?:${words})\\b`))); ) { n += count(m[1]!); seen = true; } return seen ? n : null; };
  const bags = sum("(?:(?:grosses?|grandes?|petites?|gros|grands?|petits?) )?(?:valises?|bagages?|sacs?)(?: (?:cabine|soute))?");
  if (bags !== null) raw.luggage = bags; else if (r.take(/\b(?:sans|pas de|aucun) (?:bagages?|valises?)\b/)) raw.luggage = 0;
  // « on est deux et un bébé » : le bébé s'ajoute ; « cinq dont deux enfants » : non.
  const plus = new RegExp(`\\b(?:(?:on|nous) \\S+(?: a)? ${NUM}|${NUM} (?:personnes?|passagers?|pers|pax))(?: et| plus| avec|,) ${NUM} (?:petite?s? )?(?:enfants?|bebes?)\\b`).test(r.low);
  const people = sum("(?:personnes?|passagers?|pers|pax)");
  const adults = sum("adultes?"), kids = sum("(?:enfants?|bebes?)");
  const group = people === null && adults === null ? r.take(new RegExp(`\\b(?:nous (?:sommes|serons)|on (?:est|sera))(?: a)? ${NUM}\\b(?!\\s*(?:h|:|minutes))`)) : null;
  const base = people ?? (group ? count(group[1]!) : null);
  const total = adults !== null && people === null ? adults + (kids ?? 0) : base === null ? null : base + (plus ? kids ?? 0 : 0);
  if (total !== null) raw.passengers = total;
  else if (r.take(/\b(?:je (?:suis|serai|voyage) (?:tout |toute )?seule?|toute? seule?)\b/)) raw.passengers = 1;
  else { const few = r.take(new RegExp(`\\bpour ${NUM}(?=\\s*(?:[¦,.;]|$))`)); if (few && count(few[1]!) <= 8) raw.passengers = count(few[1]!); }

  const options = new Set<NonNullable<RawDraft["options"]>[number]>();
  if (ages.length) raw.childAges = ages;
  else {
    if (r.take(/\b(?:siege bebe|cosy|nacelle)\b/) || /\bbebes?\b/.test(r.low)) options.add("baby_seat");
    if (r.take(/\bsiege (?:auto|enfant)s?\b/)) options.add("child_seat");
    if (r.take(/\brehausseurs?\b/)) options.add("booster");
  }
  if (r.take(/\b(?:pancarte|panneau)\b/)) options.add("welcome_sign");
  if (r.take(/\b(?:chiens?|chats?|animal|animaux)\b/)) options.add("pet");
  if (options.size) raw.options = [...options];
  if (r.take(/\b(?:un )?(?:van|minibus|monospace)\b/)) raw.vehicleCategory = "van";

  // Aller et retour dans le même message : une seule course est remplie, le retour est signalé.
  // « aller-retour » annonce un retour, mais la suite de la phrase parle encore de l'aller.
  let home: { day: Day | null; at: Clock | undefined } | null = /\baller(?:[ -]|[ -]et[ -])?retour\b/.test(r.low) ? { day: null, at: undefined } : null;
  const back = /(?<!\baller[ -])(?<!\baller[ -]et[ -])(?<!\baller)\b(?:et |puis |le |avec )?(?:un )?retour\b/.exec(r.low);
  if (back && back.index > 15) {
    const outward = new Reader(r.raw.slice(0, back.index));
    readDay(outward, today); readClocks(outward);
    const trip = readPlaces(outward);
    if (trip.from || trip.to || home) {
      const inward = new Reader(r.raw.slice(back.index)), day = readDay(inward, today);
      home = { day, at: readClocks(inward).find((c) => c.role === "pickup") };
      r.cut(back.index, r.low.length - back.index); notes.push(RETURN_NOTE);
    }
  }

  // Quand
  const soon = r.take(new RegExp(`\\bdans (?:environ )?(?:${NUM}\\s?(?:h|heures?)(?: ?(\\d{2}))?|(\\d{1,3}) ?(?:min|minutes?|mn))\\b`));
  if (soon) raw.pickupAt = toParisLocal(new Date(now.getTime() + (soon[3] ? +soon[3] : count(soon[1]!) * 60 + +(soon[2] ?? 0)) * 60_000));
  else {
    const day = readDay(r, today), clocks = readClocks(r);
    const at = clocks.find((c) => c.role === "pickup") ?? clocks.find((c) => c.role === "landing");
    const takeoff = clocks.find((c) => c.role === "takeoff");
    if (at) {
      const hm = `${pad(at.h)}:${pad(at.mi)}`;
      raw.pickupAt = `${iso(day ?? (hm > local.slice(11) ? today : addDays(today, 1)))}T${hm}`;
    } else if (day) notes.push(`Date lue : ${pad(day.d)}/${pad(day.m)}, heure de prise en charge à demander.`);
    const deadline = clocks.find((c) => c.role === "deadline");
    if (deadline) notes.push(`Le client veut être arrivé à ${pad(deadline.h)}:${pad(deadline.mi)}.`);
    if (takeoff) notes.push(`Départ du vol ou du train à ${pad(takeoff.h)}:${pad(takeoff.mi)}.`);
    r.take(/\b(?:demain |ce |cet |cette )?(?:matin|soir|apres[- ]midi|nuit)\b/);
  }

  raw.clientName = readName(r) ?? signed;
  r.loose = !/[A-ZÀ-Ý]/.test(text.replace(/^course /, "").trim().slice(1));
  let { from, to } = readPlaces(r);
  if (!from && !to && (asked || raw.pickupAt)) for (const part of r.raw.split(/[¦.!?\n]+/)) { const pair = twoPlaces(part); if (pair) { [from, to] = pair; break; } }
  if (from) raw.pickupAddress = from;
  if (to) raw.dropoffAddress = to;
  if (notes.length) raw.notes = notes.join(" ");
  raw.isRideRequest = !!(from && to) || ((!!from || !!to || !!raw.pickupAt) && asked);

  const draft = normalizeDraft(raw, now);
  if (!draft.isRideRequest) return draft;
  const check = new Set<DraftField>([...draft.uncertain, "pickupAt", "pickupAddress", "dropoffAddress"]);
  if (draft.clientName) check.add("clientName");
  return { ...draft, uncertain: [...check], ...(home ? { returnAt: returnTime(home, draft.pickupAt) } : {}) };
}

/** Heure du retour : le jour dit, sinon le jour de l'aller, ou le lendemain si l'heure est déjà passée. "" : à demander au client. */
function returnTime({ day, at }: { day: Day | null; at: Clock | undefined }, out: string | null): string {
  if (!at || (!day && !out)) return "";
  const hm = `${pad(at.h)}:${pad(at.mi)}`, first = out ? { y: +out.slice(0, 4), m: +out.slice(5, 7), d: +out.slice(8, 10) } : null;
  const local = `${iso(day ?? (hm > out!.slice(11) ? first! : addDays(first!, 1)))}T${hm}`;
  return out && local <= out ? "" : local;
}

/** Une réponse courte sans sa date, son heure ni ses passagers : « au 12 rue Exemple à Nantes demain à 9h » → « au 12 rue Exemple à Nantes ». */
export function placeWords(text: string, now: Date): string {
  const r = new Reader(writeSpoken(text)), local = toParisLocal(now);
  readDay(r, { y: +local.slice(0, 4), m: +local.slice(5, 7), d: +local.slice(8, 10) }); readClocks(r);
  r.take(new RegExp(`\\b(?:(?:pour|avec|a|et|nous sommes|nous serons|on est|on sera) )?${NUM} (?:personnes?|passagers?|adultes?)\\b`));
  r.take(/\b(?:demain |ce |cet |cette |le )?(?:matin|soir|apres[- ]midi|nuit)\b/);
  r.take(/\bje (?:suis|serai|voyage) (?:tout |toute )?seule?\b/);
  return r.raw.split(/¦+/).map((t) => t.replace(/^[\s,.]+|[\s,.]+$/g, "")).sort((a, b) => b.length - a.length)[0] ?? "";
}
