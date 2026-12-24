/** Données publiques minimales du portail : aucun contact, identifiant interne ni clé de photo. */
export type BookingDriverCard={slug:string;company:string;city:string|null;vehicle:string|null;category:string|null;seats:number|null;minimumCents:number};
export type BookingAccountState={kind:"guest"|"unlinked"|"account"|"unverified"|"unavailable"}|{kind:"linked";slug:string};
export type BookingChoiceMode="guest"|"linked"|"account"|"blocked";
export type BookingFilters={city:string;category:string;passengers:number};
const fold=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const capacityRank=(d:BookingDriverCard)=>d.seats===null?1:0;
/** Le minimum tarifaire n'est jamais présenté comme le prix calculé du trajet. */
export function filterBookingDrivers(items:BookingDriverCard[],filters:BookingFilters):BookingDriverCard[]{
 if(!Number.isInteger(filters.passengers)||filters.passengers<1||filters.passengers>8)return [];
 const city=fold(filters.city);
 return items.filter(d=>(!city||fold(d.city??"").includes(city))
  &&(!filters.category||d.category===filters.category)
  &&(d.seats===null||Number.isInteger(d.seats)&&d.seats>=filters.passengers))
  .sort((a,b)=>capacityRank(a)-capacityRank(b)||a.minimumCents-b.minimumCents||a.company.localeCompare(b.company,"fr"));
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
