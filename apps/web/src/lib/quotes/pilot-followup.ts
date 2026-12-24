import "server-only";
import {withUser} from "@/lib/db";
import type {BookingQuote} from "./quotes";

export const QUOTE_FOLLOWUP_STATES=["prepare","open","soon","expired","revoked","past","review"] as const;
export type QuoteFollowupState=typeof QUOTE_FOLLOWUP_STATES[number];
export type QuoteFollowupFilter="suivre"|"preparer"|"liens"|"passes"|"tout";
export type QuoteFollowupQuery={filter:QuoteFollowupFilter;q:string;page:number};
export const QUOTE_PAGE_SIZE=30;
export function parseQuoteFollowup(v:{etat?:unknown;q?:unknown;page?:unknown}):QuoteFollowupQuery{
 const filter=v.etat==="preparer"||v.etat==="liens"||v.etat==="passes"||v.etat==="tout"?v.etat:"suivre";
 const q=typeof v.q==="string"?v.q.trim().slice(0,80):"";
 const page=typeof v.page==="string"&&/^[1-9]\d{0,3}$/.test(v.page)?Math.min(500,Number(v.page)):1;
 return {filter,q,page};
}
export function quoteFollowupHref({filter,q,page}:QuoteFollowupQuery){
 return "/espace/courses/devis?"+new URLSearchParams({etat:filter,...(q?{q}:{}),...(page>1?{page:String(page)}:{})});
}
type QuoteFields=Pick<BookingQuote,"acceptedAt"|"revoked"|"expiresAt">;
/** État indicatif sur la fiche ; la base revalide toutes les actions. */
export function quoteSenderStatus(pickupAt:Date,quote:QuoteFields|null,now:Date):QuoteFollowupState{
 if(!Number.isFinite(+pickupAt)||!Number.isFinite(+now))return "review";
 if(+pickupAt<=+now)return "past";
 if(!quote)return "prepare";
 if(quote.acceptedAt)return "review";
 if(quote.revoked)return "revoked";
 if(!Number.isFinite(+quote.expiresAt))return "review";
 if(+quote.expiresAt<=+now)return "expired";
 return Math.min(+quote.expiresAt,+pickupAt)<=+now+7200_000?"soon":"open";
}
export type QuoteFollowupItem={id:string;reference:string;clientName:string|null;pickupAt:Date;pickup:string;dropoff:string;totalCents:number|null;state:QuoteFollowupState;expiresAt:Date|null};
export type QuoteFollowupData={counts:Record<QuoteFollowupState,number>;matched:number;items:QuoteFollowupItem[]};
const count=(v:unknown)=>{const n=Number(v);if(v===null||v===undefined||!Number.isSafeInteger(n)||n<0)throw Error("Suivi indisponible");return n;};
type Row={id:string;reference:string;client_name:string|null;pickup_at:string;pickup_address:string;dropoff_address:string;total_cents:number|string|null;state:QuoteFollowupState;expires_at:string|null};

/** Métadonnées strictement propriétaire, aucun jeton de devis, aucune action ni envoi.
 * Les états, compteurs et pagination sont calculés dans la même lecture RLS. */
export async function getPilotQuoteFollowup(driverId:string,query:QuoteFollowupQuery,now:Date=new Date()):Promise<QuoteFollowupData>{
 const f=parseQuoteFollowup({etat:query.filter,q:query.q,page:String(query.page)});
 const pattern=f.q?"%"+f.q.replace(/[\\%_]/g,c=>"\\"+c)+"%":null;
 const at=now.toISOString(),soon=new Date(+now+7200_000).toISOString();
 const [rows]=await withUser(driverId,sql=>[sql`
  WITH classified AS MATERIALIZED (
   SELECT b.id,b.reference,b.pickup_at,b.pickup_address,b.dropoff_address,c.full_name AS client_name,pv.total_cents,q.expires_at,
    CASE WHEN b.pickup_at <= ${at}::timestamptz THEN 'past'
         WHEN q.accepted_at IS NOT NULL OR b.client_id IS NULL OR pv.total_cents IS NULL THEN 'review'
         WHEN q.id IS NULL THEN 'prepare'
         WHEN q.revoked_at IS NOT NULL THEN 'revoked'
         WHEN q.expires_at <= ${at}::timestamptz THEN 'expired'
         WHEN least(q.expires_at,b.pickup_at) <= ${soon}::timestamptz THEN 'soon'
         ELSE 'open' END AS state
   FROM app.bookings b LEFT JOIN app.clients c ON c.id=b.client_id LEFT JOIN app.price_versions pv ON pv.id=b.price_version_id
   LEFT JOIN LATERAL (
     SELECT q.id,q.expires_at,q.accepted_at,q.revoked_at FROM app.quotes q WHERE q.booking_id=b.id
     ORDER BY (q.accepted_at IS NOT NULL) DESC,(q.revoked_at IS NULL) DESC,q.created_at DESC,q.id DESC LIMIT 1
   ) q ON true
   WHERE b.owner_driver_id=${driverId} AND b.status = 'quoted'
     AND (${pattern}::text IS NULL OR b.reference ILIKE ${pattern} OR c.full_name ILIKE ${pattern} OR b.pickup_address ILIKE ${pattern} OR b.dropoff_address ILIKE ${pattern})
  ), filtered AS MATERIALIZED (
   SELECT *,CASE state WHEN 'review' THEN 0 WHEN 'soon' THEN 1 WHEN 'expired' THEN 2 WHEN 'revoked' THEN 3 WHEN 'prepare' THEN 4 WHEN 'open' THEN 5 ELSE 6 END AS priority
   FROM classified WHERE CASE ${f.filter}::text
    WHEN 'suivre' THEN state<>'past'
    WHEN 'preparer' THEN state IN ('prepare','expired','revoked','review')
    WHEN 'liens' THEN state IN ('open','soon')
    WHEN 'passes' THEN state='past'
    ELSE true END
  ), selected AS (
   SELECT * FROM filtered ORDER BY priority,least(expires_at,pickup_at),pickup_at,id LIMIT ${QUOTE_PAGE_SIZE} OFFSET ${(f.page-1)*QUOTE_PAGE_SIZE}
  )
  SELECT jsonb_build_object(
   'counts',(SELECT jsonb_build_object('prepare',count(*) FILTER(WHERE state='prepare'),'open',count(*) FILTER(WHERE state='open'),
    'soon',count(*) FILTER(WHERE state='soon'),'expired',count(*) FILTER(WHERE state='expired'),'revoked',count(*) FILTER(WHERE state='revoked'),
    'past',count(*) FILTER(WHERE state='past'),'review',count(*) FILTER(WHERE state='review')) FROM classified),
   'matched',(SELECT count(*) FROM filtered),
   'items',coalesce((SELECT jsonb_agg(to_jsonb(s)-'priority' ORDER BY s.priority,least(s.expires_at,s.pickup_at),s.pickup_at,s.id) FROM selected s),'[]'::jsonb)
  ) AS data
 `]);
 const d=(rows as {data:{counts:Record<QuoteFollowupState,number|string>;matched:number|string;items:Row[]}}[])[0]?.data;
 if(!d||!d.counts||!Array.isArray(d.items))throw Error("Suivi indisponible");
 const counts=Object.fromEntries(QUOTE_FOLLOWUP_STATES.map(s=>[s,count(d.counts[s])])) as Record<QuoteFollowupState,number>;
 const items=d.items.map(r=>{
  if(!QUOTE_FOLLOWUP_STATES.includes(r.state)||!Number.isFinite(+new Date(r.pickup_at)))throw Error("Suivi indisponible");
  return {id:r.id,reference:r.reference,clientName:r.client_name,pickupAt:new Date(r.pickup_at),pickup:r.pickup_address,dropoff:r.dropoff_address,
   totalCents:r.total_cents===null?null:count(r.total_cents),state:r.state,expiresAt:r.expires_at?new Date(r.expires_at):null};
 });
 return {counts,matched:count(d.matched),items};
}
