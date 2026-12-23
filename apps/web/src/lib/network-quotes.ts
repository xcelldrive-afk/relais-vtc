import "server-only";
import { z } from "zod";
import { withUser } from "@/lib/db";
const date=z.iso.datetime({offset:true});
const cents=z.number().int().positive().nullable();
const commission=z.union([z.literal(0),z.number().int().min(500).max(2000)]);
const response=z.object({answered_at:date.nullable(),total_cents:cents,net_cents:cents});
const comparison=z.object({
 state:z.enum(["none","open","stale","expired","closed"]),round_id:z.uuid().nullable(),
 expires_at:date.nullable(),commission_bp:commission.nullable(),has_final_consent:z.boolean().optional(),
 items:z.array(response.extend({company:z.string()})).max(5)
});
const invite=response.extend({
 id:z.uuid(),reference:z.string().regex(/^RV-\d{4}-\d{6}$/),expires_at:date,pickup_at:date,
 pickup:z.string(),dropoff:z.string(),passengers:z.number().int().min(1).max(8),luggage:z.number().int().min(0).max(12),
 category:z.enum(["berline","van","premium","electrique"]),distance_m:z.number().int().nonnegative().nullable(),
 duration_s:z.number().int().nonnegative().nullable(),options:z.record(z.string(),z.number().int().positive()),
 commission_bp:commission
});
export type NetworkQuoteComparison=z.infer<typeof comparison>;
export type NetworkQuoteInvite=z.infer<typeof invite>;

export async function getNetworkQuoteComparison(user:string,ref:string):Promise<NetworkQuoteComparison|null>{
 if(!/^RV-\d{4}-\d{6}$/.test(ref))return null;
 const [rows]=await withUser(user,sql=>[sql`SELECT app.network_quote_comparison(${ref}) AS data`]);
 return comparison.nullable().parse(rows[0]?.data??null);
}
export async function getNetworkQuoteInvites(user:string):Promise<NetworkQuoteInvite[]>{
 const [rows]=await withUser(user,sql=>[sql`SELECT app.my_network_quote_invites() AS data`]);
 return z.array(invite).max(50).parse(rows[0]?.data);
}
