import "server-only";
import { z } from "zod";
import { withUser } from "@/lib/db";
const date=z.iso.datetime({offset:true});
const result=z.object({expires_at:date.nullable(),selected_id:z.uuid().nullable(),selected_at:date.nullable()});
const item=z.object({id:z.uuid(),company:z.string(),total_cents:z.number().int().min(100).max(1_000_000),available:z.boolean()});
const ownerPublication=result.extend({state:z.enum(["none","ready","open","stale","expired","closed"]),round_id:z.uuid().nullable(),published_at:date.nullable(),items:z.array(item.extend({published:z.boolean()})).max(5)});
const passengerPublication=result.extend({state:z.enum(["none","open","stale","expired","closed"]),reference:z.string().regex(/^RV-\d{4}-\d{6}$/),pickup:z.string(),dropoff:z.string(),pickup_at:date,category:z.enum(["berline","van","premium","electrique"]),items:z.array(item).max(5)});
export type OwnerPublication=z.infer<typeof ownerPublication>;
export type PassengerPublication=z.infer<typeof passengerPublication>;
export async function getOwnerPublication(id:string,ref:string):Promise<OwnerPublication|null>{
 if(!/^RV-\d{4}-\d{6}$/.test(ref))return null;
 const [rows]=await withUser(id,sql=>[sql`SELECT app.network_quote_owner_publication(${ref}) AS data`]);
 return ownerPublication.nullable().parse(rows[0]?.data??null);
}
export async function getPassengerPublication(id:string,ref:string):Promise<PassengerPublication|null>{
 if(!/^RV-\d{4}-\d{6}$/.test(ref))return null;
 const [rows]=await withUser(id,sql=>[sql`SELECT app.passenger_network_quote_choices(${ref}) AS data`]);
 return passengerPublication.nullable().parse(rows[0]?.data??null);
}

const reviewBase=z.object({invite_id:z.uuid(),company:z.string(),total_cents:z.number().int().min(100).max(1_000_000),state:z.enum(["awaiting_owner","awaiting_admin","checked","consented","offer_pending","offer_accepted","offer_closed","stale"]),owner_reviewed_at:date.nullable(),admin_checked_at:date.nullable(),consented_at:date.nullable().optional(),offer_expires_at:date.nullable().optional(),can_finalize:z.boolean().optional(),reprice:z.object({previous_cents:z.number().int().positive(),new_cents:z.number().int().min(100).max(1_000_000),state:z.enum(["ready","consented","blocked","stale","replaced"]),consented_at:date.nullable(),replacement_reference:z.string().regex(/^RV-\d{4}-\d{6}$/).nullable().optional()}).optional()});
const reviewPrivate=reviewBase.extend({price_changed:z.boolean(),current_cents:z.number().int().positive()});
export type NetworkQuoteReview=z.infer<typeof reviewBase>;
export type PrivateNetworkQuoteReview=z.infer<typeof reviewPrivate>;
export async function getNetworkQuoteReview(id:string,ref:string,mode:"private"):Promise<PrivateNetworkQuoteReview|null>;
export async function getNetworkQuoteReview(id:string,ref:string,mode:"passenger"):Promise<NetworkQuoteReview|null>;
export async function getNetworkQuoteReview(id:string,ref:string,mode:"private"|"passenger"){
 if(!/^RV-\d{4}-\d{6}$/.test(ref))return null;
 const [rows]=await withUser(id,sql=>[sql`SELECT app.network_quote_review(${ref}) AS data`]);
 return (mode==="private"?reviewPrivate:reviewBase).nullable().parse(rows[0]?.data??null);
}
