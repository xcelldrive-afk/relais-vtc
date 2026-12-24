import type {Metadata} from "next";
import {connection} from "next/server";
import {redirect} from "next/navigation";
import {isDriverPilot} from "@/lib/pilot-config";
import {hubPrefill} from "@/lib/hub-prefill";
import {readBookingAccount,readBookingChoices} from "@/lib/booking-portal-server";
import {ReservationPortal} from "./portal";

export const metadata:Metadata={title:"Réserver un chauffeur",description:"Préparez votre trajet en VTC, choisissez votre chauffeur et consultez le prix calculé avant votre demande.",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function BookingPortalPage({searchParams}:{searchParams:Promise<{vers?:string|string[];depuis?:string|string[]}>}){
 await connection();
 if(!isDriverPilot(process.env))redirect("/chauffeurs");
 const [account,params]=await Promise.all([readBookingAccount(),searchParams]);
 const choices=await readBookingChoices(account);
 const prefill=hubPrefill(params);
 return <ReservationPortal account={account} choices={choices} initialFrom={prefill.from} initialTo={prefill.to}/>;
}
