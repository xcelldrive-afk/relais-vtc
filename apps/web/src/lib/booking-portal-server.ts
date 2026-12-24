import "server-only";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {passengerClientLink} from "@/lib/client-links";
import {getPublicDriver,type PublicDriver} from "@/lib/public-booking";
import {getDirectory} from "@/lib/directory";
import type {BookingAccountState,BookingDriverCard} from "./booking-portal";

/** Vérification à nouveau côté serveur, sans se fier à un slug/compte transmis par le client. */
export async function readBookingAccount():Promise<BookingAccountState>{
 try{
  const user=await getCurrentUser();
  if(!user)return {kind:"guest"};
  const identity=passengerIdentity(user);
  if(!identity)return {kind:"unverified"};
  const link=await passengerClientLink(identity.id);
  return link?{kind:"linked",slug:link.slug}:{kind:"unlinked"};
 }catch{return {kind:"unavailable"};}
}
export function bookingDriverCard(d:PublicDriver):BookingDriverCard{
 return {slug:d.slug,company:d.company,city:d.city,vehicle:d.vehicleLabel,category:d.vehicleCategory,seats:d.seats,minimumCents:d.tariff.minimumCents};
}
export async function readBookingChoices(account:BookingAccountState):Promise<BookingDriverCard[]|null>{
 try{
  if(account.kind==="linked"){
   const driver=await getPublicDriver(account.slug);
   return driver&&driver.slug===account.slug?[bookingDriverCard(driver)]:[];
  }
  if(account.kind==="unavailable"||account.kind==="unverified")return [];
  return (await getDirectory()).map(d=>({slug:d.slug,company:d.company,city:d.city,vehicle:d.vehicle,category:d.category,seats:d.seats,minimumCents:d.minimumCents}));
 }catch{return null;}
}
