"use server";
import {isDriverPilot} from "@/lib/pilot-config";
import {getPublicDriver,type PublicDriver} from "@/lib/public-booking";
import {bookingModeForChoice} from "@/lib/booking-portal";
import {readBookingAccount} from "@/lib/booking-portal-server";

export type BookingSelection={slug:string;company:string;vehicle:string|null;seats:number|null;options:PublicDriver["options"];accountBooking:boolean};
export type BookingSelectionResult={selection:BookingSelection}|{error:string};

/** Aucun prix, compte, ni disponibilité ne sont décidés par le navigateur. */
export async function selectBookingDriver(slug:unknown,passengers:unknown):Promise<BookingSelectionResult>{
 if(!isDriverPilot(process.env)||typeof slug!=="string"||typeof passengers!=="number"||!Number.isInteger(passengers)||passengers<1||passengers>8)return {error:"Vérifiez votre trajet et le chauffeur choisi."};
 const mode=bookingModeForChoice(await readBookingAccount(),slug);
 if(mode==="blocked")return {error:"Votre compte ou votre rattachement a changé. Revenez dans votre espace passager avant de réserver."};
 try{
  const driver=await getPublicDriver(slug);
  if(!driver||driver.slug!==slug)return {error:"Ce chauffeur ne propose plus de réservation en ligne."};
  if(driver.seats!==null&&driver.seats<passengers)return {error:"La capacité du véhicule a changé. Ajustez le nombre de passagers ou choisissez un autre chauffeur."};
  return {selection:{slug:driver.slug,company:driver.company,vehicle:driver.vehicleLabel,seats:driver.seats,options:driver.options,accountBooking:mode==="linked"}};
 }catch{return {error:"Impossible de vérifier le chauffeur pour le moment. Réessayez sans envoyer de demande."};}
}
