/**
 * Réserver en parlant : la conversation, sans micro ni écran. Une phrase libre, puis une question à la fois sur ce qui manque.
 * Rien n'est décidé à la place du client : un lieu qui peut être confondu est choisi par lui, et le récapitulatif se valide à l'écran.
 */
import { placeWords, readRideText, spokenNumber, toParisLocal, writeSpoken, type RideDraft } from "@relais/shared";
import type { Place, Point } from "@/lib/address-search";
import { knownPlaces, vagueKind } from "@/lib/addresses/known";
import { localDateLabel } from "@/lib/local-date-label";
import { markSaved, unmark, type SavedPlace } from "@/lib/saved-places";

export type Side = "from" | "to";
export type Slot = Side | "when" | "passengers";
export type Dialog = {
  started: boolean; from: Place | null; to: Place | null; pickupAt: string; passengers: number | null; luggage: number | null;
  /** Lieux entendus, pas encore choisis. */ heard: Record<Side, string>; found: Record<Side, Place[] | null>;
  /** « la gare », « l’aéroport » : la ville reste à dire. */ vague: Record<Side, string>;
  /** Jour dit sans l’heure. */ when: string;
  error: string;
  /** Dernière phrase entendue quand elle n'a pas été comprise : montrée au client, qui peut la corriger. */ missed: string;
  /** À signaler au récapitulatif. */ options: boolean; back: boolean; /** « tous les lundis » : la première course, puis à répéter. */ weekly: boolean;
  /** Adresses enregistrées du client : « chez moi ». */ saved: readonly SavedPlace[];
};
export type Step = { kind: "start" } | { kind: "search"; side: Side; query: string } | { kind: "choose"; side: Side; places: Place[] } | { kind: "ask"; slot: Slot } | { kind: "recap" };

export const newDialog = (saved: readonly SavedPlace[] = []): Dialog => ({
  started: false, from: null, to: null, pickupAt: "", passengers: null, luggage: null, heard: { from: "", to: "" }, found: { from: null, to: null }, vague: { from: "", to: "" }, when: "", error: "", missed: "", options: false, back: false, weekly: false, saved,
});

const otherOf = (side: Side): Side => (side === "from" ? "to" : "from");
/** L'autre lieu du trajet, s'il est déjà situé : « la gare » est celle d'à côté. */
export function nearOf(d: Dialog, side: Side): Point | null {
  const o = otherOf(side), p = d[o] ?? knownPlaces(d.heard[o])[0];
  return p ? { lat: p.lat, lon: p.lon } : null;
}
export function stepOf(d: Dialog): Step {
  if (!d.started) return { kind: "start" };
  // « De la gare à Clisson » : l'arrivée d'abord, elle dit de quelle gare on parle.
  const later = !d.from && !d.to && vagueKind(d.heard.from) && !nearOf(d, "from") && !vagueKind(d.heard.to);
  for (const side of later ? (["to", "from"] as const) : (["from", "to"] as const)) {
    if (d[side]) continue;
    if (!d.heard[side]) return { kind: "ask", slot: side };
    const places = d.found[side];
    return places ? { kind: "choose", side, places } : { kind: "search", side, query: d.heard[side] };
  }
  if (!d.pickupAt) return { kind: "ask", slot: "when" };
  if (d.passengers === null) return { kind: "ask", slot: "passengers" };
  return { kind: "recap" };
}

const RANKS = ["Un", "Deux", "Trois"];
/** Le code postal ne se lit pas à voix haute. */
const spoken = (p: Place) => p.label.replace(/ \d{5} /, ", ");
const people = (n: number) => `${n} passager${n > 1 ? "s" : ""}`;
/** Question affichée, et texte lu à voix haute. */
export function promptOf(d: Dialog): { title: string; say: string } {
  const s = stepOf(d), q = (title: string, say = title) => ({ title, say: d.error ? `${d.error} ${say}` : say });
  if (s.kind === "start") return q("Dites votre trajet en une phrase");
  if (s.kind === "search") return { title: "Recherche de l’adresse…", say: "" };
  if (s.kind === "choose") {
    const title = s.side === "from" ? "Quel est votre lieu de départ ?" : "Quel est votre lieu d’arrivée ?";
    return q(title, s.places.length === 1 ? `${s.side === "from" ? "Départ" : "Arrivée"} : ${spoken(s.places[0]!)}. C’est bien ça ?` : `${title} ${s.places.map((p, i) => `${RANKS[i]}, ${spoken(p)}.`).join(" ")}`);
  }
  if (s.kind === "ask") return q({ from: "D’où partez-vous ?", to: "Où allez-vous ?", when: d.when ? "À quelle heure ?" : "Quel jour et à quelle heure ?", passengers: "Combien de passagers ?" }[s.slot]);
  return q("Votre trajet est prêt", `Départ : ${spoken(d.from!)}. Arrivée : ${spoken(d.to!)}. ${localDateLabel(d.pickupAt).replace(/ (\d{2}):00$/, " $1 heures").replace(/ (\d{2}):(\d{2})$/, " $1 heures $2")}, ${people(d.passengers!)}. Vérifiez à l’écran, puis touchez Voir le prix.`);
}

const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").toLowerCase().replace(/[.!?,;]+$/g, "").trim();
function numberIn(text: string): number | null {
  const t = plain(text), digits = /\b(\d{1,2})\b/.exec(t);
  if (digits) return Number(digits[1]);
  if (/\b(?:tout seul|toute seule|seul|seule|moi)\b/.test(t)) return 1;
  for (const w of t.split(/[^a-z-]+/)) { const n = spokenNumber(w); if (n) return n; }
  return null;
}
/** Rang dans la liste : la réponse entière doit être un choix, sinon « 12 rue des Deux Ponts » en serait un. */
function rankIn(text: string, size: number): number | "none" | null {
  const t = plain(text).replace(/^(?:(?:oui|non|c'est|ce sera|je prends|je veux|choix|adresse|numero|option|le|la|l'|plutot)\b[ ,']*)+(?=.)/, "").replace(/ (?:adresse|choix|s'il vous plait|svp|merci)$/, "");
  if (/^(?:non|aucun|aucune|non,? aucune?|aucune des (?:deux|trois)|pas ca|ni l'un ni l'autre|autre|une autre)$/.test(t)) return "none";
  if (size === 1 && /^(?:oui|ouais|exact|exactement|voila|ok|d'accord|bien ca|ca|c'est ca|oui c'est (?:bien )?ca|tout a fait)$/.test(plain(text))) return 0;
  const i = [/^(?:premiere?|une?|1|1ere?|1er)$/, /^(?:deuxieme|seconde?|deux|2|2e|2eme)$/, /^(?:troisieme|derniere?|trois|3|3e|3eme)$/].findIndex((re) => re.test(t));
  return i >= 0 && i < size ? i : null;
}
/** Réponse à « D'où partez-vous ? » : le lieu, sans les mots autour. */
export function placeIn(text: string): string {
  let t = text.trim().replace(/[.!?]+$/, "").replace(/[ ,]+(?:s['’]il (?:vous|te) pla[iî]t|svp|merci)$/i, "");
  for (let before = ""; before !== t; ) {
    before = t;
    t = t.replace(/^(?:alors|euh|eh bien|ben|bah|oui|non|bonjour|donc|voilà|en fait|plutôt)[ ,]+/i, "")
      .replace(/^(?:(?:je|on|nous) (?:pars?|partons|partirai|partirais|vais|va|allons|suis|est|sommes|serai|sera|serons|voudrais aller|veux aller|voudrais partir|veux partir|dois aller|souhaite aller)|(?:venez|viens) me (?:chercher|prendre)|(?:prenez|récupérez|déposez|emmenez|amenez)[- ]moi|il faut (?:venir )?me (?:chercher|prendre)|ce sera|ça sera|c['’]est|le départ est|départ|arrivée|destination|direction|jusqu(?=['’]))(?![\p{L}])\s*:?\s*/iu, "")
      .replace(/^(?:chez (?:moi|nous)|(?:mon|notre) (?:adresse|domicile)(?: est| c['’]est)?)[ ,:]+(?:au |le )?(?=\S)/i, "")
      .replace(/^[àÀ] (?=[Ll]a \p{Lu})/u, "")
      .replace(/^(?:['’](?:[àa] l['’]|[àa] la |aux? |[àa] )|depuis |l['’]|de l['’]|de la |du |des |de |d['’]|[àa] l['’]|[àa] la |aux? |[àa] |vers |pour |chez )/iu, "").trimStart();
  }
  t = t.trim();
  return t ? t[0]!.toUpperCase() + t.slice(1, 200) : "";
}

const earliest = (now: Date) => toParisLocal(new Date(now.getTime() + 65 * 60_000));
function setWhen(d: Dialog, r: RideDraft, text: string, now: Date): Dialog {
  if (!r.pickupAt) return d;
  if (r.pickupAt < earliest(now)) return { ...d, pickupAt: "", when: "", error: TOO_SOON };
  return { ...d, pickupAt: r.pickupAt, when: text };
}
const setPeople = (d: Dialog, n: number | null): Dialog => (n === null ? d : n >= 1 && n <= 8 ? { ...d, passengers: n } : { ...d, passengers: null, error: "Un véhicule prend 8 passagers au plus." });
const DAY = /\b(?:ce soir|ce matin|ce midi|cette nuit|cet apres[- ]midi|dans \d+ jours?|demain|aujourd'hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|le \d{1,2}(?:er)?|\d{1,2}(?:er)? (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre))\b/;
const saysDay = (text: string) => DAY.test(plain(writeSpoken(text)));
const NOW = /\b(?:tout de suite|maintenant|immediatement|des que possible|le plus (?:vite|tot) possible|au plus vite)\b/;
const TOO_SOON = "Il faut réserver au moins une heure à l’avance.";
/** « neuf », « 9 30 » : une heure, puisque c'est la question posée. */
function bareClock(text: string): string {
  const t = plain(text).replace(/^(?:a|vers|pour|plutot) /, ""), one = spokenNumber(t);
  if (one !== null) return `${one}h`;
  const m = /^(\d{1,2})[ .](\d{2})$/.exec(t);
  return m ? `${m[1]}h${m[2]}` : text;
}
const ONE_PLACE = /^(?:(?:la |l['’])?(?:gare|a[ée]roport)(?: .*)?|\p{Lu}[\p{L}'’-]*(?: (?:de|du|des|en|sur|la|le|les|\p{Lu}[\p{L}'’-]*))*)$/u;
const HELLO = /^(?:bonjour|bonsoir|salut|merci|oui|non|all[oô]|ok|d'accord|test|taxi|chauffeur|voiture|stop|je|on|nous|un|une)\b/i;
/** Une adresse et sa ville (« 12 rue Exemple à Nantes ») : un seul lieu, pas un trajet. */
const STREET = /^(?:(?:au|du|de|depuis|le) )?\d{1,4}(?: ?(?:bis|ter))?,? (?:rue|avenue|boulevard|place|quai|chemin|allee|route|impasse|square|cours|passage)\b/;

/** Ce que le client vient de dire ou d'écrire, selon la question en cours. */
export function hear(before: Dialog, text: string, now: Date): Dialog {
  const d = settle(noteWeekly(understand(before, markSaved(oneRide(text), before.saved), now), text));
  return d === before ? d : { ...d, missed: d.error ? text.trim().slice(0, 300) : "" };
}
const WEEKLY = /\b(?:(?:tous|toutes) les (?:jours|matins|soirs|semaines|lundis?|mardis?|mercredis?|jeudis?|vendredis?|samedis?|dimanches?)|chaque (?:jour|matin|soir|semaine|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche))\b/;
/** « tous les jours » ne donne pas de date : sans lui, le lieu juste avant reste entier. « tous les lundis » en donne une et reste. */
const oneRide = (text: string) => text.replace(/\s*(?<!\p{L})(?:(?:tous|toutes) les (?:jours|semaines)|chaque (?:jour|semaine))(?!\p{L})/giu, "")
  // « tous les soirs à 8 h » : 20 h.
  .replace(/(?<!\p{L})(?:tous les|chaque|le) (matin|soir)s? (?:à|vers) ((?:\d{1,2}|\p{L}+) ?(?:heures?|h)(?: ?\d{2}(?!\d))?)(?!\p{L})/giu, "à $2 du $1").replace(/(?<!\p{L})(?:tous les|chaque) (matin|soir)s?(?!\p{L})/giu, "le $1");
const noteWeekly = (d: Dialog, text: string): Dialog => (!d.weekly && WEEKLY.test(plain(text)) ? { ...d, weekly: true } : d);
/** « chez moi » : l'adresse enregistrée, ou la question qui manque. */
function settle(before: Dialog): Dialog {
  let d = before;
  for (const side of ["from", "to"] as const) {
    if (!d.heard[side]) continue;
    const u = unmark(d.heard[side], d.saved);
    if ("place" in u) d = { ...choose(d, side, u.place), error: d.error };
    else if ("missing" in u) d = { ...d, heard: { ...d.heard, [side]: "" }, error: d.error || (u.missing === "work" ? "Je ne connais pas l’adresse de votre travail. Donnez la rue et la ville." : "Je ne connais pas encore votre adresse. Donnez la rue et la ville.") };
    else if (u.text !== d.heard[side]) d = { ...d, heard: { ...d.heard, [side]: u.text } };
  }
  return d;
}
/** Plusieurs transcriptions de la même phrase : la première, sauf si elle seule n'est pas comprise. */
export function hearBest(before: Dialog, texts: string[], now: Date): Dialog {
  const first = hear(before, texts[0] ?? "", now);
  return first.error ? texts.slice(1).map((t) => hear(before, t, now)).find((d) => d !== before && !d.error) ?? first : first;
}
function understand(before: Dialog, text: string, now: Date): Dialog {
  const said = text.trim().slice(0, 1000), s = stepOf(before);
  let d: Dialog = { ...before, error: "" };
  if (!said || s.kind === "search") return before;
  // « course » : le lecteur ne lit que les messages qui parlent d'un trajet, et une réponse courte n'en a pas les mots.
  const r = readRideText(`course ${said}`, now);
  if (s.kind === "choose") {
    const rank = rankIn(said, s.places.length);
    if (typeof rank === "number") return choose(d, s.side, s.places[rank]!);
    if (rank === null && /^(?:oui|ouais|ok|d'accord|c'est (?:bien )?ca|voila|exact)\b/.test(plain(said)) && plain(said).length < 20) return { ...d, error: "Laquelle ? Dites « la première » ou « la deuxième »." };
    // Le trajet entier redit : on repart de lui.
    if (r.pickupAddress && r.dropoffAddress && /\b(?:de|du|depuis|pars|entre)\b/.test(plain(said)) && !STREET.test(plain(placeIn(said)))) return understand({ ...newDialog(d.saved), passengers: d.passengers, luggage: d.luggage, options: d.options, back: d.back, weekly: d.weekly, pickupAt: r.pickupAt ? "" : d.pickupAt, when: d.when }, text, now);
    // Le lieu redit avec ses mots : gardé s'il ne désigne qu'une seule proposition.
    const named = plain(placeIn(said)), same = named.length > 3 ? s.places.filter((p) => plain(p.label).includes(named)) : [];
    if (rank === null && same.length === 1) return choose(d, s.side, same[0]!);
    if (rank === "none") return { ...d, heard: { ...d.heard, [s.side]: "" }, found: { ...d.found, [s.side]: null } };
    // « La Baule », puis « 12 avenue Exemple » : la rue est dans la ville proposée.
    const next = placeIn(placeWords(said, now)) || placeIn(said), city = s.places[0]?.kind === "poi" && STREET.test(plain(next)) && !/ a /.test(plain(next)) && !/\d{5}/.test(next) ? s.places[0].label.split(",")[0] : "";
    return { ...d, heard: { ...d.heard, [s.side]: city ? `${next} à ${city}` : next }, found: { ...d.found, [s.side]: null } };
  }
  if (s.kind === "recap") {
    const t = plain(said), slot: Slot | null = /depart|pars|partir/.test(t) ? "from" : /arrivee|destination|aller/.test(t) ? "to" : /heure|jour|date/.test(t) ? "when" : /passager|personne/.test(t) ? "passengers" : null;
    return slot ? reopen(d, slot) : /^(?:non|pas ca|c'est faux)/.test(t) ? { ...d, error: "Touchez la ligne à changer." } : d;
  }
  const slot = s.kind === "ask" ? s.slot : null;
  if (slot === "passengers") {
    // Un trajet d'exemple autour de la réponse : sans lui, « deux adultes et un enfant » n'est pas lu comme une demande.
    const who = readRideText(`course de Nantes à Rezé. ${said}`, now), n = who.passengers ?? numberIn(said);
    d = { ...d, luggage: who.luggage ?? d.luggage, options: d.options || Object.keys(who.options).length > 0 || who.optionChoices.length > 0 };
    return n === null ? { ...d, error: "Je n’ai pas compris le nombre." } : setPeople(d, n);
  }
  if (slot === "when") {
    if (NOW.test(plain(said))) return { ...d, error: TOO_SOON };
    const hour = bareClock(said);
    // Le jour déjà dit reste : « samedi », puis « à 8 heures », c'est samedi à 8 heures.
    const joined = d.when && !saysDay(said) ? readRideText(`course ${d.when}. ${hour}`, now) : null;
    const whole = joined?.pickupAt ? joined : readRideText(`course ${hour}`, now);
    if (whole.pickupAt) return setWhen(d, whole, d.when && !saysDay(said) ? `${d.when}. ${hour}` : said, now);
    return saysDay(said) ? { ...d, when: said } : { ...d, error: "Je n’ai pas compris l’heure." };
  }
  const heard = { ...d.heard };
  if (slot === null) {
    // « Gare de Nantes à La Baule » : le départ est dit sans « de ». Relu avec, et gardé seulement s'il donne les deux lieux.
    const again = r.pickupAddress || /^(?:on|je|j'|il|elle|nous|bonjour)\b/i.test(said) ? r : readRideText(`course de ${said}`, now), t = again.pickupAddress && again.dropoffAddress ? again : r;
    heard.from = t.pickupAddress ?? ""; heard.to = t.dropoffAddress ?? "";
    // « La Baule » tout court : c'est là que le client veut aller.
    const alone = placeWords(said, now);
    if (!heard.from && !heard.to && ONE_PLACE.test(alone) && !HELLO.test(alone)) heard.to = placeIn(alone);
  }
  else {
    // Une réponse peut contenir le trajet entier, ou le jour et l'heure en plus du lieu.
    const place = placeIn(placeWords(said, now)), other = slot === "from" ? d.to || d.heard.to : d.from || d.heard.from;
    const single = STREET.test(plain(place)) || (other && / a /.test(` ${plain(place)} `) && !/\b(?:de|du|depuis|pars|pour|vers|vais)\b.* a /.test(plain(said)));
    const both = !single && r.pickupAddress && r.dropoffAddress;
    if (both && !d.from) heard.from = r.pickupAddress!;
    if (both && (slot === "to" || !d.to)) heard.to = r.dropoffAddress!;
    if (!both) heard[slot] = d.vague[slot] && place && !vagueKind(place) && !/^(?:gare|aeroport|\d)/.test(plain(place)) ? `${d.vague[slot]} de ${place}` : place;
    // La date dite à la place du lieu est gardée, et le lieu redemandé.
    if (!heard[slot]) d.error = slot === "from" ? "Je n’ai pas compris le lieu de départ." : "Je n’ai pas compris le lieu d’arrivée.";
  }
  d = { ...d, started: true, heard, found: { from: heard.from === d.heard.from ? d.found.from : null, to: heard.to === d.heard.to ? d.found.to : null }, luggage: r.luggage ?? d.luggage,
    options: d.options || Object.keys(r.options).length > 0 || r.optionChoices.length > 0, back: d.back || !!r.notes?.includes("retour") || /\baller[- ]retour\b/.test(plain(said)) };
  if (r.pickupAt) d = setWhen(d, r, said, now); else if (saysDay(said)) d = { ...d, when: said };
  if (r.passengers !== null) d = setPeople(d, r.passengers);
  const nothing = slot === null && !heard.from && !heard.to && !d.pickupAt && !d.when && d.passengers === null && !d.error;
  if (!nothing) return NOW.test(plain(said)) && !d.pickupAt && !d.error ? { ...d, error: TOO_SOON } : d;
  // Deuxième phrase non comprise : on passe aux questions, une par une, plutôt que de redemander la même chose.
  return before.error ? { ...before, started: true, error: "Reprenons pas à pas." } : { ...before, error: "Je n’ai pas reconnu de trajet. Dites un départ, une arrivée et une heure." };
}

/** Réponse de la recherche d'adresses. `null` : service en panne. */
export function receive(d: Dialog, side: Side, places: Place[] | null, sure = false): Dialog {
  if (sure && places?.length === 1) return choose(d, side, places[0]!);
  const kind = vagueKind(d.heard[side]);
  if (places && !places.length && kind) return { ...d, vague: { ...d.vague, [side]: kind === "gare" ? "Gare" : "Aéroport" }, heard: { ...d.heard, [side]: "" }, found: { ...d.found, [side]: null }, error: kind === "gare" ? "Quelle gare ? Dites la ville." : "Quel aéroport ? Dites la ville." };
  if (places?.length) return { ...d, found: { ...d.found, [side]: places.slice(0, 3) } };
  return { ...d, heard: { ...d.heard, [side]: "" }, found: { ...d.found, [side]: null }, error: places ? `Je ne trouve pas « ${d.heard[side]} ». Donnez la rue et la ville.` : "La recherche d’adresses ne répond pas. Réessayez, ou remplissez les champs." };
}
export const choose = (d: Dialog, side: Side, place: Place): Dialog => ({ ...d, [side]: place, heard: { ...d.heard, [side]: "" }, found: { ...d.found, [side]: null }, vague: { ...d.vague, [side]: "" }, error: "" });
export function reopen(d: Dialog, slot: Slot): Dialog {
  if (slot === "when") return { ...d, pickupAt: "", when: "", error: "" };
  if (slot === "passengers") return { ...d, passengers: null, error: "" };
  return { ...d, [slot]: null, heard: { ...d.heard, [slot]: "" }, found: { ...d.found, [slot]: null }, error: "" };
}
