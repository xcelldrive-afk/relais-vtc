import "server-only";
import { withUser } from "@/lib/db";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type CommissionChoice={commissionBp:number|null;locked:boolean};
export async function getDispatchCommissionChoice(id:string,bookingId:string):Promise<CommissionChoice|null>{
  if(!uuid.test(bookingId))return null;
  const [rows]=await withUser(id,sql=>[sql`SELECT app.booking_commission_choice(${bookingId}::uuid) AS data`]);
  const data=(rows as {data:{commission_bp:number|null;locked:boolean}|null}[])[0]?.data;
  return data?{commissionBp:data.commission_bp,locked:data.locked}:null;
}
