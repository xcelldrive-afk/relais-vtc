import type {Metadata} from "next";
import {connection} from "next/server";
import {hasFullApp} from "@/lib/pilot-config";
import {hubPrefill} from "@/lib/hub-prefill";
import {readBookingAccount,readBookingChoices} from "@/lib/booking-portal-server";
import {cityBySlug} from "@relais/shared";
import {readSavedPlaces} from "@/lib/saved-places-reader";
import {ReservationPortal} from "./portal";

export const metadata:Metadata={title:"Réserver un chauffeur",description:"Préparez votre trajet en VTC, choisissez votre chauffeur et consultez le prix calculé avant votre demande.",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function BookingPortalPage({searchParams}:{searchParams:Promise<{vers?:string|string[];depuis?:string|string[];ville?:string|string[]}>}){
 await connection();
 const [account,params]=await Promise.all([readBookingAccount(),searchParams]);
 const [choices,saved]=await Promise.all([readBookingChoices(account),account.kind==="guest"||account.kind==="unverified"?null:readSavedPlaces()]);
 const prefill=hubPrefill(params);
 return <ReservationPortal account={account} choices={choices} initialFrom={prefill.from} initialTo={prefill.to} initialCity={typeof params.ville==="string"?cityBySlug(params.ville)?.name??"":""} pilot={hasFullApp(process.env)} saved={saved}/>;
}
