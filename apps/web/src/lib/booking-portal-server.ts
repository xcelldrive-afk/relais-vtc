import "server-only";
import {isDriverPilot,isPilotAccountBookingEnabled} from "./pilot-config";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {passengerClientLink} from "@/lib/client-links";
import {getPublicDriver,type PublicDriver} from "@/lib/public-booking";
import {departmentsOf,getDirectory,type DirectoryEntry} from "@/lib/directory";
import {cityBySlug,departmentByCode} from "@relais/shared";
import type {BookingAccountState,BookingDriverCard} from "./booking-portal";
import {bookingContactPrefill,type BookingContactPrefill} from "./booking-contact";

/** Vérification à nouveau côté serveur, sans se fier à un slug/compte transmis par le client. */
export async function readBookingContext():Promise<{account:BookingAccountState;contact?:BookingContactPrefill}>{
 // Les comptes passagers n'existent que sur le pilote : ailleurs, on réserve sans compte.
 if(!isDriverPilot(process.env))return {account:{kind:"guest"}};
 try{
  const user=await getCurrentUser();
  if(!user)return {account:{kind:"guest"}};
  const identity=passengerIdentity(user);
  if(!identity)return {account:{kind:"unverified"}};
  const link=await passengerClientLink(identity.id);
  return link?{account:{kind:"linked",slug:link.slug},contact:bookingContactPrefill(identity,user.name)}:isPilotAccountBookingEnabled(process.env)?{account:{kind:"account"},contact:bookingContactPrefill(identity,user.name)}:{account:{kind:"unlinked"}};
 }catch{return {account:{kind:"unavailable"}};}
}
export async function readBookingAccount():Promise<BookingAccountState>{return (await readBookingContext()).account;}
/** Villes choisies par le chauffeur et ses départements : « 44 », « Loire-Atlantique », « Saint-Nazaire ». */
const areaNames=(d:DirectoryEntry)=>[...(d.cities??[]).flatMap(c=>cityBySlug(c)?.name??[]),...[...departmentsOf(d)].flatMap(c=>[c,departmentByCode(c)!.name])];
export function bookingDriverCard(d:PublicDriver):BookingDriverCard{
 return {slug:d.slug,company:d.company,city:d.city,vehicle:d.vehicleLabel,category:d.vehicleCategory,seats:d.seats,minimumCents:d.tariff.minimumCents,areas:[]};
}
export async function readBookingChoices(account:BookingAccountState):Promise<BookingDriverCard[]|null>{
 try{
  if(account.kind==="linked"){
   const driver=await getPublicDriver(account.slug);
   return driver&&driver.slug===account.slug?[bookingDriverCard(driver)]:[];
  }
  if(account.kind==="unavailable"||account.kind==="unverified")return [];
  return (await getDirectory()).map(d=>({slug:d.slug,company:d.company,city:d.city,vehicle:d.vehicle,category:d.category,seats:d.seats,minimumCents:d.minimumCents,areas:areaNames(d)}));
 }catch{return null;}
}
