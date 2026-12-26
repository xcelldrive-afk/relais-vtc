import type { RideDraft } from "./intake";
import { parisLocalToUtc, toParisLocal } from "./paris-time";

export const SEAT_KEYS = ["baby_seat", "child_seat", "booster"] as const;
export type SeatKey = typeof SEAT_KEYS[number];
export type SeatNeeds = Record<SeatKey, number>;
export type DialogueField = "pickupAddress" | "dropoffAddress" | "pickupAt" | "passengers" | "luggage" | "seats";
export type ReservationDialogue = { draft: RideDraft; dateConfirmed: boolean; seats: SeatNeeds | null };
type Answer = { ok: true; state: ReservationDialogue } | { ok: false; error: string };
const whole = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const address = (v: unknown): v is string => typeof v === "string" && v.trim().length >= 3 && v.trim().length <= 160 && /\p{L}/u.test(v) && !/[\r\n]/.test(v);
function validDate(v: unknown, now: Date): v is string {
  if (typeof v !== "string") return false;
  const at = parisLocalToUtc(v);
  return !!at && toParisLocal(at) === v && at.getTime() >= now.getTime() + 65 * 60_000 && at.getTime() <= now.getTime() + 400 * 86_400_000;
}
function validSeats(v: unknown, passengers: number): v is SeatNeeds {
  if (!v || typeof v !== "object") return false;
  const s = v as Partial<SeatNeeds>;
  return SEAT_KEYS.every(k => whole(s[k],0,8)) && SEAT_KEYS.reduce((n,k) => n + (s[k] ?? 0),0) <= passengers;
}
export function startDialogue(draft: RideDraft): ReservationDialogue {
  return { draft: { ...draft, isRideRequest: true, options: { ...draft.options }, uncertain: [...draft.uncertain] }, dateConfirmed: false, seats: null };
}
export function nextQuestion(state: ReservationDialogue, now: Date): DialogueField | null {
  const d = state.draft;
  if (!address(d.pickupAddress)) return "pickupAddress";
  if (!address(d.dropoffAddress)) return "dropoffAddress";
  if (!state.dateConfirmed || !validDate(d.pickupAt,now)) return "pickupAt";
  if (!whole(d.passengers,1,8)) return "passengers";
  if (!whole(d.luggage,0,10)) return "luggage";
  if (!validSeats(state.seats,d.passengers)) return "seats";
  return null;
}
export function answerDialogue(state: ReservationDialogue, field: DialogueField, value: unknown, now: Date): Answer {
  if (nextQuestion(state,now) !== field) return { ok:false,error:"Cette étape n’est plus disponible. Vérifiez le récapitulatif." };
  const draft = { ...state.draft };
  const s = { ...state,draft };
  if (field === "pickupAddress" || field === "dropoffAddress") {
    if (!address(value)) return {ok:false,error:"Indiquez un lieu ou une adresse précise."};
    draft[field] = value.trim();
  } else if (field === "pickupAt") {
    if (!validDate(value,now)) return {ok:false,error:"Choisissez une date et une heure valides, au moins 65 minutes à l’avance."};
    draft.pickupAt = value; s.dateConfirmed = true;
  } else if (field === "passengers" || field === "luggage") {
    if (!whole(value,field === "passengers" ? 1:0,field === "passengers" ? 8:10)) return {ok:false,error:field === "passengers" ? "Indiquez 1 à 8 passagers.":"Indiquez 0 à 10 bagages."};
    draft[field] = value;
  } else {
    if (!validSeats(value,draft.passengers ?? 0)) return {ok:false,error:"Le nombre de sièges doit être valide et ne pas dépasser le nombre de passagers."};
    s.seats = Object.fromEntries(SEAT_KEYS.map(k=>[k,value[k]])) as SeatNeeds;
  }
  return {ok:true,state:s};
}
/** Brouillon seulement : adresses, capacité, tarif et envoi restent contrôlés par la réservation. */
export function finishDialogue(state: ReservationDialogue,now: Date): RideDraft | null {
  if (nextQuestion(state,now) !== null || !state.seats) return null;
  const options = {...state.draft.options};
  for (const k of SEAT_KEYS) {
    delete options[k];
    if (state.seats[k] > 0) options[k] = state.seats[k];
  }
  const uncertain = new Set(state.draft.uncertain.filter(f=>!["pickupAt","passengers","luggage","options"].includes(f)));
  uncertain.add("pickupAddress"); uncertain.add("dropoffAddress");
  return {...state.draft,options,optionChoices:[],uncertain:[...uncertain]};
}
export function seatRequestSummary(draft: RideDraft): string {
  const labels = {baby_seat:"siège bébé",child_seat:"siège enfant",booster:"rehausseur"};
  const requested = SEAT_KEYS.flatMap(k => { const n = draft.options[k] ?? 0; return n > 0 ? [`${n} ${n>1?labels[k].replace("siège","sièges")+(k==="booster"?"s":""):labels[k]}`] : []; });
  return requested.length ? `Sièges demandés : ${requested.join(", ")} (à confirmer avec le chauffeur).` : "Aucun siège enfant demandé.";
}

/** Conserve les quantités, même lorsqu'elles dépassent celles facturables en ligne. Ne les tronque jamais. */
export function seatNeedsForBooking(draft?: RideDraft): Partial<Record<SeatKey,number>> {
  return Object.fromEntries(SEAT_KEYS.flatMap(k=>{const n=draft?.options[k]??0;return Number.isInteger(n)&&n>0?[[k,n]]:[];}));
}
export function seatBookingIssue(chosen: Partial<Record<SeatKey,number>>, offered: Partial<Record<SeatKey,number>>,passengers:number) {
  return {
    unsupported: SEAT_KEYS.filter(k=>(chosen[k]??0)>0&&(!Object.hasOwn(offered,k)||(chosen[k]??0)>3)),
    excess: SEAT_KEYS.reduce((n,k)=>n+(chosen[k]??0),0)>passengers,
  };
}
