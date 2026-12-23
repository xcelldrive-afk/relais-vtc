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
