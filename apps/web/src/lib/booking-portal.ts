/** Données publiques minimales du portail : aucun contact, identifiant interne ni clé de photo. */
export type BookingDriverCard={slug:string;company:string;city:string|null;vehicle:string|null;category:string|null;seats:number|null;minimumCents:number;/** Autres villes et départements où il prend des clients. */areas?:string[]};
export type BookingAccountState={kind:"guest"|"unlinked"|"account"|"unverified"|"unavailable"}|{kind:"linked";slug:string};
export type BookingChoiceMode="guest"|"linked"|"account"|"blocked";
export type BookingFilters={city:string;category:string;passengers:number};
const fold=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const capacityRank=(d:BookingDriverCard)=>d.seats===null?1:0;
/** Le minimum tarifaire n'est jamais présenté comme le prix calculé du trajet. */
export function filterBookingDrivers(items:BookingDriverCard[],filters:BookingFilters):BookingDriverCard[]{
 if(!Number.isInteger(filters.passengers)||filters.passengers<1||filters.passengers>8)return [];
 const city=fold(filters.city);
 return items.filter(d=>(!city||[d.city??"",...(d.areas??[])].some(a=>fold(a).includes(city)))
  &&(!filters.category||d.category===filters.category)
  &&(d.seats===null||Number.isInteger(d.seats)&&d.seats>=filters.passengers))
  .sort((a,b)=>capacityRank(a)-capacityRank(b)||a.minimumCents-b.minimumCents||a.company.localeCompare(b.company,"fr"));
}
/** Prix calculés d'abord, du moins cher au plus cher ; puis sans prix ; les indisponibles à la fin. */
export function sortByPrice<T extends {slug:string}>(items:T[],prices:Record<string,{cents:number}|{unavailable:true}>):T[]{
 const rank=(d:T)=>{const p=prices[d.slug];return !p?1:"cents" in p?0:2;},cents=(d:T)=>{const p=prices[d.slug];return p&&"cents" in p?p.cents:0;};
 return [...items].sort((a,b)=>rank(a)-rank(b)||cents(a)-cents(b));
}
/** Le choix réseau d'un client rattaché passe exclusivement par son référent. */
export function bookingModeForChoice(state:BookingAccountState,slug:string):BookingChoiceMode{
 if(state.kind==="linked")return state.slug===slug?"linked":"blocked";
 if(state.kind==="account")return "account";
 if(state.kind==="guest"||state.kind==="unlinked")return "guest";
 return "blocked";
}
export const BOOKING_PORTAL_URL="/reserver";
export function bookingPortalHub(hub:"aeroport"|"gare",direction:"vers"|"depuis"="vers"){
 return BOOKING_PORTAL_URL+"?"+direction+"="+(hub==="aeroport"?"aeroport-nantes-atlantique":"gare-de-nantes");
}
