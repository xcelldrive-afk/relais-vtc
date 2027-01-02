"use server";
import {headers} from "next/headers";
import {comparePublicRide,getPublicDriver,PublicBookingError,type Comparison,type PublicDriver} from "@/lib/public-booking";
import {allowRouteEstimate,clientKey} from "@/lib/rate-limit";
import {bookingModeForChoice} from "@/lib/booking-portal";
import {readBookingContext} from "@/lib/booking-portal-server";
import type {BookingContactPrefill} from "@/lib/booking-contact";

export type BookingSelection={slug:string;company:string;vehicle:string|null;seats:number|null;options:PublicDriver["options"];accountBooking:boolean;historyBooking?:boolean;contact?:BookingContactPrefill};
export type BookingSelectionResult={selection:BookingSelection}|{error:string};

/** Aucun prix, compte, ni disponibilité ne sont décidés par le navigateur. */
export async function selectBookingDriver(slug:unknown,passengers:unknown):Promise<BookingSelectionResult>{
 if(typeof slug!=="string"||typeof passengers!=="number"||!Number.isInteger(passengers)||passengers<1||passengers>8)return {error:"Vérifiez votre trajet et le chauffeur choisi."};
 const {account,contact}=await readBookingContext();
 const mode=bookingModeForChoice(account,slug);
 if(mode==="blocked")return {error:"Votre compte ou votre chauffeur habituel a changé. Revenez dans votre espace passager avant de réserver."};
 try{
  const driver=await getPublicDriver(slug);
  if(!driver||driver.slug!==slug)return {error:"Ce chauffeur ne propose plus de réservation en ligne."};
  if(driver.seats!==null&&driver.seats<passengers)return {error:"Cette voiture n’a plus assez de places. Changez le nombre de passagers ou choisissez un autre chauffeur."};
  return {selection:{slug:driver.slug,company:driver.company,vehicle:driver.vehicleLabel,seats:driver.seats,options:driver.options,accountBooking:mode==="linked",...(mode==="account"?{historyBooking:true}:{}),...((mode==="linked"||mode==="account")&&contact?{contact}:{})}};
 }catch{return {error:"Ce chauffeur n’a pas pu être vérifié. Rien n’a été envoyé : réessayez dans un instant."};}
}

/** Prix du trajet chez les chauffeurs affichés. Purement indicatif pour le choix : tout est recalculé avant l'envoi. */
export async function compareDrivers(slugs:unknown,ride:unknown):Promise<{comparison:Comparison}|{error:string}>{
 if(!Array.isArray(slugs)||slugs.length<1||slugs.length>12||slugs.some(s=>typeof s!=="string"))return {error:"Comparaison indisponible."};
 if(!allowRouteEstimate(clientKey(await headers())))return {error:"Trop de calculs en peu de temps. Réessayez dans quelques minutes."};
 try{return {comparison:await comparePublicRide(slugs as string[],ride)};}
 catch(e){return {error:e instanceof PublicBookingError?(e.reason==="returnAt"?"Le retour doit partir après la fin de l’aller.":"Vérifiez les adresses et l’heure du trajet."):"Les prix n’ont pas pu être calculés. Vous pouvez choisir un chauffeur pour voir le sien."};}
}
