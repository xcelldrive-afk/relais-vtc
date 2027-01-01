import type { RideDraft } from "@relais/shared";
export type PlatformImport = {
 platform:string;platformRef:string;amount:string;fromText:string;toText:string;pickupAt:string;
 passengers:number|null;luggage:number|null;vehicle:RideDraft["vehicleCategory"];passengerName:string;passengerPhone:string;notes:string;
 warnings:string[];separateRide:boolean;
};
export function preparePlatformImport(_draft:RideDraft):PlatformImport|null{return null;}
export type PlatformReadiness={platform:string;platformRef:string;from:boolean;to:boolean;pickupAt:string;passengers:number|null;luggage:number|null;passengerName:string;amountCents:number|null;notes:string;imported:boolean;reviewed:boolean};
export function platformRideReady(_input:PlatformReadiness):boolean{return false;}
