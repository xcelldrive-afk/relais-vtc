import "server-only";
import { sqlOwner } from "@/lib/db";

export type SeriesReceipt={count:number};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isSeriesReceiptId(value:unknown):value is string {
  return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
}

/** Lecture serveur : booking_series n'est pas lisible par app_user. Le seul identifiant de compte
 * provient de la session vérifiée du passager. Exiger la série entière, et ne retourner que le compte de lignes. */
export async function readPassengerSeriesReceipt(userId:string,seriesId:unknown):Promise<SeriesReceipt|null>{
  if(typeof userId!=="string"||!UUID.test(userId)||!isSeriesReceiptId(seriesId))return null;
  const rows=await sqlOwner()`SELECT count(*)::int AS count
    FROM app.booking_series s LEFT JOIN app.passenger_booking_accounts a ON a.booking_id=s.booking_id
    WHERE s.series_id=${seriesId}::uuid
    HAVING count(*) BETWEEN 1 AND 12
     AND count(*) FILTER (WHERE a.passenger_user_id = ${userId}::uuid) = count(*)
     AND min(s.created_at)>=now()-interval '24 hours'`;
  if(!Array.isArray(rows)||rows.length!==1)return null;
  const count=(rows[0] as {count?:unknown})?.count;
  if((typeof count!=="number"&&typeof count!=="string")||(typeof count==="string"&&!/^\d+$/.test(count)))return null;
  const n=Number(count);
  return Number.isSafeInteger(n)&&n>=1&&n<=12?{count:n}:null;
}
