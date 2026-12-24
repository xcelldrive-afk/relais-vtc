import "server-only";
import { withUser } from "@/lib/db";
export type PassengerView="upcoming"|"past";
export const PASSENGER_PAGE_SIZE=30;
export const passengerBookingView=(v:unknown):PassengerView=>v==="past"?"past":"upcoming";
export function passengerBookingPage(v:unknown){return typeof v==="string"&&/^[1-9][0-9]{0,3}$/.test(v)?Number(v):1;}
type Row={reference:string;pickup_at:string;status:string;pickup:string;dropoff:string;company:string;tracking_token:string|null;network_requested?:boolean;network_pending?:boolean;replacement_reference?:string|null};
export async function passengerBookings(userId:string,view:PassengerView="upcoming",page=1){
  const [rows]=await withUser(userId,sql=>[sql`SELECT app.passenger_own_bookings(${passengerBookingView(view)},${passengerBookingPage(String(page))}::int) AS data`]);
  const data=(rows as {data:{counts:Record<PassengerView,number>;items:Row[]}}[])[0]?.data;
  if(!data)throw new Error("Historique indisponible");
  return {counts:data.counts,items:data.items.map(row=>({reference:row.reference,pickupAt:new Date(row.pickup_at),status:row.status,pickup:row.pickup,dropoff:row.dropoff,company:row.company,...(row.network_requested?{networkRequested:true,networkPending:row.network_pending===true}:{}),...(row.replacement_reference&&/^RV-\d{4}-\d{6}$/.test(row.replacement_reference)?{replacementReference:row.replacement_reference}:{}),trackingHref:row.tracking_token&&/^[A-Za-z0-9_-]{24}$/.test(row.tracking_token)?`/suivi/${row.tracking_token}`:null}))};
}

/** Relire uniquement une course terminée du compte authentifié. La page est
 * celle de l'historique qui a présenté le lien ; si elle a changé, revenir à la liste. */
export async function repeatPassengerRoute(userId:string,params:{reference?:unknown;page?:unknown;sens?:unknown}):Promise<{from:string;to:string}|null>{
  if(typeof params.reference!=="string"||!/^RV-\d{4}-\d{6}$/.test(params.reference))return null;
  if(params.page!==undefined&&(typeof params.page!=="string"||!/^[1-9][0-9]{0,3}$/.test(params.page)))return null;
  if(params.sens!==undefined&&params.sens!=="aller"&&params.sens!=="retour")return null;
  const page=passengerBookingPage(params.page);
  const {items}=await passengerBookings(userId,"past",page);
  const item=items.find(r=>r.reference===params.reference&&r.status==="completed"&&!r.replacementReference);
  if(!item)return null;
  const from=item.pickup?.trim(),to=item.dropoff?.trim();
  if(!from||!to||from.length<3||to.length<3||from.length>200||to.length>200)return null;
  return params.sens==="retour"?{from:to,to:from}:{from,to};
}
