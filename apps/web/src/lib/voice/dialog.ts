/**
 * Réserver en parlant : la conversation, sans micro ni écran. Une phrase libre, puis une question à la fois sur ce qui manque.
 * Rien n'est décidé à la place du client : chaque adresse est choisie par lui, et le récapitulatif se valide à l'écran.
 */
import { readRideText, toParisLocal, type RideDraft } from "@relais/shared";
import type { Place } from "@/lib/address-search";
import { localDateLabel } from "@/lib/local-date-label";

export type Side = "from" | "to";
export type Slot = Side | "when" | "passengers";
export type Dialog = {
  started: boolean; from: Place | null; to: Place | null; pickupAt: string; passengers: number | null; luggage: number | null;
  /** Lieux entendus, pas encore choisis. */ heard: Record<Side, string>; found: Record<Side, Place[] | null>;
  /** Jour dit sans l’heure. */ when: string;
  error: string;
  /** À signaler au récapitulatif. */ options: boolean; back: boolean;
};
export type Step = { kind: "start" } | { kind: "search"; side: Side; query: string } | { kind: "choose"; side: Side; places: Place[] } | { kind: "ask"; slot: Slot } | { kind: "recap" };

export const newDialog = (): Dialog => ({
  started: false, from: null, to: null, pickupAt: "", passengers: null, luggage: null, heard: { from: "", to: "" }, found: { from: null, to: null }, when: "", error: "", options: false, back: false,
});

export function stepOf(d: Dialog): Step {
  if (!d.started) return { kind: "start" };
  for (const side of ["from", "to"] as const) {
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
const people = (n: number) => `${n} passager${n > 1 ? "s" : ""}`;
/** Question affichée, et texte lu à voix haute. */
export function promptOf(d: Dialog): { title: string; say: string } {
  const s = stepOf(d), q = (title: string, say = title) => ({ title, say: d.error ? `${d.error} ${say}` : say });
  if (s.kind === "start") return q("Dites votre trajet en une phrase");
  if (s.kind === "search") return { title: "Recherche de l’adresse…", say: "" };
  if (s.kind === "choose") {
    const title = s.side === "from" ? "Quel est votre lieu de départ ?" : "Quel est votre lieu d’arrivée ?";
    return q(title, s.places.length === 1 ? `${s.side === "from" ? "Départ" : "Arrivée"} : ${s.places[0]!.label}. C’est bien ça ?` : `${title} ${s.places.map((p, i) => `${RANKS[i]}, ${p.label}.`).join(" ")}`);
  }
  if (s.kind === "ask") return q({ from: "D’où partez-vous ?", to: "Où allez-vous ?", when: d.when ? "À quelle heure ?" : "Quel jour et à quelle heure ?", passengers: "Combien de passagers ?" }[s.slot]);
  return q("Votre trajet est prêt", `De ${d.from!.label}, à ${d.to!.label}, ${localDateLabel(d.pickupAt).replace(/ (\d{2}):00$/, " $1 heures").replace(/ (\d{2}):(\d{2})$/, " $1 heures $2")}, ${people(d.passengers!)}. Vérifiez à l’écran, puis touchez Voir le prix.`);
}

const NUMBERS = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit"];
const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").toLowerCase().replace(/[.!?,;]+$/g, "").trim();
function numberIn(text: string): number | null {
  const t = plain(text), digits = /\b(\d{1,2})\b/.exec(t);
  if (digits) return Number(digits[1]);
  if (/\b(?:tout seul|toute seule|seul|seule|moi)\b/.test(t)) return 1;
  const i = NUMBERS.findIndex((n) => new RegExp(`\\b${plain(n)}e?\\b`).test(t));
  return i > 0 ? i : null;
}
/** Rang dans la liste : la réponse entière doit être un choix, sinon « 12 rue des Deux Ponts » en serait un. */
function rankIn(text: string, size: number): number | "none" | null {
  const t = plain(text).replace(/^(?:(?:c'est|je prends|choix|numero|option|le|la|l'|plutot) ?)+/, "");
  if (/^(?:non|aucun|aucune|aucune des (?:deux|trois)|pas ca|ni l'un ni l'autre|autre|une autre)$/.test(t)) return "none";
  if (size === 1 && /^(?:oui|ouais|exact|exactement|voila|ok|d'accord|bien ca|ca|c'est ca|oui c'est (?:bien )?ca|tout a fait)$/.test(t)) return 0;
  const i = [/^(?:premiere?|une?|1|1ere?|1er)$/, /^(?:deuxieme|seconde?|deux|2|2e|2eme)$/, /^(?:troisieme|derniere?|trois|3|3e|3eme)$/].findIndex((re) => re.test(t));
  return i >= 0 && i < size ? i : null;
}
/** Réponse à « D'où partez-vous ? » : le lieu, sans les mots autour. */
export function placeIn(text: string): string {
  const t = text.trim().replace(/[.!?]+$/, "").replace(/^(?:alors|euh|eh bien|ben|bah)[ ,]+/i, "")
    .replace(/^(?:(?:je|on|nous) (?:pars?|partons|partirai|vais|va|allons|voudrais aller|veux aller)|ce sera|c['’]est|départ|arrivée|destination)\s*:?\s*/i, "")
    .replace(/^(?:[Dd]epuis |[Dd]e l['’]|[Dd]e la |[Dd]u |[Dd]es |[Dd]e |[Dd]['’]|[Àà] l['’]|[Àà] la |[Aa]ux? |[Àà] |[Vv]ers |[Pp]our |[Cc]hez )+/, "").trim();
  return t ? t[0]!.toUpperCase() + t.slice(1, 200) : "";
}

const earliest = (now: Date) => toParisLocal(new Date(now.getTime() + 65 * 60_000));
function setWhen(d: Dialog, r: RideDraft, text: string, now: Date): Dialog {
  if (!r.pickupAt) return d;
  if (r.pickupAt < earliest(now)) return { ...d, pickupAt: "", when: "", error: "Il faut réserver au moins une heure à l’avance." };
  return { ...d, pickupAt: r.pickupAt, when: text };
}
const setPeople = (d: Dialog, n: number | null): Dialog => (n === null ? d : n >= 1 && n <= 8 ? { ...d, passengers: n } : { ...d, passengers: null, error: "Un véhicule prend 8 passagers au plus." });
const DAY = /\b(?:demain|aujourd'hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|le \d{1,2}(?:er)?|\d{1,2}(?:er)? (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre))\b/;
const saysDay = (text: string) => DAY.test(plain(text));

/** Ce que le client vient de dire ou d'écrire, selon la question en cours. */
export function hear(before: Dialog, text: string, now: Date): Dialog {
  const said = text.trim().slice(0, 1000), s = stepOf(before);
  let d: Dialog = { ...before, error: "" };
  if (!said || s.kind === "search") return before;
  // « course » : le lecteur ne lit que les messages qui parlent d'un trajet, et une réponse courte n'en a pas les mots.
  const r = readRideText(`course ${said}`, now);
  if (s.kind === "choose") {
    const rank = rankIn(said, s.places.length);
    if (typeof rank === "number") return choose(d, s.side, s.places[rank]!);
    if (rank === "none") return { ...d, heard: { ...d.heard, [s.side]: "" }, found: { ...d.found, [s.side]: null } };
    return { ...d, heard: { ...d.heard, [s.side]: placeIn(said) }, found: { ...d.found, [s.side]: null } };
  }
  if (s.kind === "recap") {
    const t = plain(said), slot: Slot | null = /depart|pars|partir/.test(t) ? "from" : /arrivee|destination|aller/.test(t) ? "to" : /heure|jour|date/.test(t) ? "when" : /passager|personne/.test(t) ? "passengers" : null;
    return slot ? reopen(d, slot) : /^(?:non|pas ca|c'est faux)/.test(t) ? { ...d, error: "Touchez la ligne à changer." } : d;
  }
  const slot = s.kind === "ask" ? s.slot : null;
  if (slot === "passengers") {
    const n = r.passengers ?? numberIn(said);
    d = { ...d, luggage: r.luggage ?? d.luggage };
    return n === null ? { ...d, error: "Je n’ai pas compris le nombre." } : setPeople(d, n);
  }
  if (slot === "when") {
    const whole = r.pickupAt ? r : readRideText(`course ${d.when} ${said}`, now);
    if (whole.pickupAt) return setWhen(d, whole, said, now);
    return saysDay(said) ? { ...d, when: said } : { ...d, error: "Je n’ai pas compris l’heure." };
  }
  const heard = { ...d.heard };
  if (slot === null) {
    // « Gare de Nantes à La Baule » : le départ est dit sans « de ». Relu avec, et gardé seulement s'il donne les deux lieux.
    const again = r.pickupAddress ? r : readRideText(`course de ${said}`, now), t = again.pickupAddress && again.dropoffAddress ? again : r;
    heard.from = t.pickupAddress ?? ""; heard.to = t.dropoffAddress ?? "";
  }
  else {
    // Une réponse peut contenir le trajet entier, ou le jour et l'heure en plus du lieu.
    const both = r.pickupAddress && r.dropoffAddress, extra = r.pickupAt || r.passengers !== null;
    if (both && !d.from) heard.from = r.pickupAddress!;
    if (both && (slot === "to" || !d.to)) heard.to = r.dropoffAddress!;
    if (!both) heard[slot] = (extra ? r.dropoffAddress ?? r.pickupAddress : null) ?? placeIn(said);
  }
  d = { ...d, started: true, heard, found: { from: heard.from === d.heard.from ? d.found.from : null, to: heard.to === d.heard.to ? d.found.to : null }, luggage: r.luggage ?? d.luggage,
    options: d.options || Object.keys(r.options).length > 0 || r.optionChoices.length > 0, back: d.back || !!r.notes?.includes("retour") };
  if (r.pickupAt) d = setWhen(d, r, said, now); else if (saysDay(said)) d = { ...d, when: said };
  if (r.passengers !== null) d = setPeople(d, r.passengers);
  const nothing = slot === null && !heard.from && !heard.to && !d.pickupAt && !d.when && d.passengers === null && !d.error;
  return nothing ? { ...before, error: "Je n’ai pas reconnu de trajet. Dites un départ, une arrivée et une heure." } : d;
}

/** Réponse de la recherche d'adresses. `null` : service en panne. */
export function receive(d: Dialog, side: Side, places: Place[] | null): Dialog {
  if (places?.length) return { ...d, found: { ...d.found, [side]: places.slice(0, 3) } };
  return { ...d, heard: { ...d.heard, [side]: "" }, found: { ...d.found, [side]: null }, error: places ? `Je ne trouve pas « ${d.heard[side]} ». Ajoutez la ville.` : "La recherche d’adresses ne répond pas. Réessayez, ou remplissez les champs." };
}
export const choose = (d: Dialog, side: Side, place: Place): Dialog => ({ ...d, [side]: place, heard: { ...d.heard, [side]: "" }, found: { ...d.found, [side]: null }, error: "" });
export function reopen(d: Dialog, slot: Slot): Dialog {
  if (slot === "when") return { ...d, pickupAt: "", when: "", error: "" };
  if (slot === "passengers") return { ...d, passengers: null, error: "" };
  return { ...d, [slot]: null, heard: { ...d.heard, [slot]: "" }, found: { ...d.found, [slot]: null }, error: "" };
}
