import "server-only";
import {withUser} from "@/lib/db";
import {offerExpiry} from "./shares";

export const OWNER_SHARE_STATES=["open","soon","expired","assigned","returned","withdrawn","closed","past","review"] as const;
export type OwnerShareState=typeof OWNER_SHARE_STATES[number];
export type OwnerShareFilter="suivre"|"reprendre"|"actives"|"attribuees"|"closes"|"tout";
export type OwnerShareQuery={filter:OwnerShareFilter;q:string;page:number};
export const OWNER_SHARE_PAGE_SIZE=30;
export function parseOwnerShares(v:{etat?:unknown;q?:unknown;page?:unknown}):OwnerShareQuery{
 const filter=v.etat==="reprendre"||v.etat==="actives"||v.etat==="attribuees"||v.etat==="closes"||v.etat==="tout"?v.etat:"suivre";
 return {filter,q:typeof v.q==="string"?v.q.trim().slice(0,80):"",page:typeof v.page==="string"&&/^[1-9]\d{0,3}$/.test(v.page)?Math.min(500,Number(v.page)):1};
}
export function ownerSharesHref({filter,q,page}:OwnerShareQuery){
 return "/espace/propositions/partages?"+new URLSearchParams({etat:filter,...(q?{q}:{}),...(page>1?{page:String(page)}:{})});
}
/** Échéance indicative d'une offre encore enregistrée comme proposée ; aucune mutation. */
export function offeredShareTiming(pickupAt:Date,expiresAt:Date,now:Date):"open"|"soon"|"expired"|"past"|"review"{
 if(![pickupAt,expiresAt,now].every(d=>Number.isFinite(+d)))return "review";
 if(+pickupAt<=+now)return "past";
 if(+expiresAt<=+now)return "expired";
 return Math.min(+pickupAt,+expiresAt)<=+now+7200_000?"soon":"open";
}
/** Même limite de création que shareBooking ; la décision finale reste côté serveur. */
export function shareWindowStatus(pickupAt:Date,now:Date):"past"|"too_late"|"available"|"review"{
 if(![pickupAt,now].every(d=>Number.isFinite(+d)))return "review";
 if(+pickupAt<=+now)return "past";
 return offerExpiry(pickupAt,now)?"available":"too_late";
}
export type OwnerShareItem={id:string;reference:string;pickupAt:Date;pickup:string;dropoff:string;state:OwnerShareState;targeted:boolean;commissionBp:number;expiresAt:Date;withdrawnLate:boolean};
export type OwnerShareData={counts:Record<OwnerShareState,number>;matched:number;items:OwnerShareItem[]};
const int=(v:unknown)=>{const n=Number(v);if(v===null||v===undefined||!Number.isSafeInteger(n)||n<0)throw Error("Suivi indisponible");return n;};
type Row={id:string;reference:string;pickup_at:string;pickup_address:string;dropoff_address:string;state:OwnerShareState;targeted:boolean;commission_bp:number|string;expires_at:string;withdrawn_late:boolean};

/** Dernière offre du détenteur, avec priorité à l'offre toujours ouverte ou acceptée.
 * Ne lit aucun contact ni motif de désistement ; les actions existantes restent revalidées par la base. */
export async function getPilotOwnerShares(driverId:string,query:OwnerShareQuery,now:Date=new Date()):Promise<OwnerShareData>{
 const f=parseOwnerShares({etat:query.filter,q:query.q,page:String(query.page)});
 const pattern=f.q?"%"+f.q.replace(/[\\%_]/g,c=>"\\"+c)+"%":null;
 const at=now.toISOString(),soon=new Date(+now+7200_000).toISOString();
 const [rows]=await withUser(driverId,sql=>[sql`
  WITH classified AS MATERIALIZED (
   SELECT b.id,b.reference,b.pickup_at,b.pickup_address,b.dropoff_address,
    s.to_driver_id IS NOT NULL AS targeted,s.commission_bp,s.expires_at,coalesce(s.withdrawn_late,false) AS withdrawn_late,
    CASE WHEN b.status IN ('completed','cancelled','no_show') THEN 'closed'
         WHEN s.status='accepted' AND s.accepted_by IS NOT NULL AND b.assigned_driver_id=s.accepted_by
          AND b.assigned_driver_id<>b.owner_driver_id AND b.status IN ('accepted','en_route','arrived','on_board') THEN 'assigned'
         WHEN s.status='accepted' THEN 'review'
         WHEN b.pickup_at<=${at}::timestamptz THEN 'past'
         WHEN b.status<>'confirmed' OR (b.assigned_driver_id IS NOT NULL AND b.assigned_driver_id<>b.owner_driver_id) THEN 'review'
         WHEN s.withdrawn_at IS NOT NULL THEN 'returned'
         WHEN s.status='expired' OR (s.status='offered' AND s.expires_at<=${at}::timestamptz) THEN 'expired'
         WHEN s.status='offered' AND least(s.expires_at,b.pickup_at)<=${soon}::timestamptz THEN 'soon'
         WHEN s.status='offered' THEN 'open'
         WHEN s.status IN ('cancelled','declined') THEN 'withdrawn'
         ELSE 'review' END AS state
   FROM app.bookings b JOIN LATERAL (
     SELECT s.status,s.to_driver_id,s.commission_bp,s.expires_at,s.accepted_by,s.withdrawn_at,s.withdrawn_late
     FROM app.shares s WHERE s.booking_id=b.id AND s.from_driver_id=${driverId}
     ORDER BY (s.status IN ('offered','accepted')) DESC,s.offered_at DESC,s.id DESC LIMIT 1
   ) s ON true
   WHERE b.owner_driver_id=${driverId}
    AND (${pattern}::text IS NULL OR b.reference ILIKE ${pattern} OR b.pickup_address ILIKE ${pattern} OR b.dropoff_address ILIKE ${pattern})
  ), filtered AS MATERIALIZED (
   SELECT *,CASE state WHEN 'review' THEN 0 WHEN 'returned' THEN 1 WHEN 'soon' THEN 2 WHEN 'expired' THEN 3 WHEN 'withdrawn' THEN 4 WHEN 'open' THEN 5 WHEN 'assigned' THEN 6 WHEN 'past' THEN 7 ELSE 8 END AS priority
   FROM classified WHERE CASE ${f.filter}::text
    WHEN 'suivre' THEN state NOT IN ('closed','past')
    WHEN 'reprendre' THEN state IN ('review','returned','expired','withdrawn')
    WHEN 'actives' THEN state IN ('open','soon')
    WHEN 'attribuees' THEN state='assigned'
    WHEN 'closes' THEN state IN ('closed','past')
    ELSE true END
  ), selected AS (
   SELECT * FROM filtered ORDER BY priority,CASE WHEN state IN ('closed','past') THEN pickup_at END DESC NULLS LAST,pickup_at,id
    LIMIT ${OWNER_SHARE_PAGE_SIZE} OFFSET ${(f.page-1)*OWNER_SHARE_PAGE_SIZE}
  )
  SELECT jsonb_build_object(
   'counts',(SELECT jsonb_build_object('open',count(*) FILTER(WHERE state='open'),'soon',count(*) FILTER(WHERE state='soon'),
    'expired',count(*) FILTER(WHERE state='expired'),'assigned',count(*) FILTER(WHERE state='assigned'),'returned',count(*) FILTER(WHERE state='returned'),
    'withdrawn',count(*) FILTER(WHERE state='withdrawn'),'closed',count(*) FILTER(WHERE state='closed'),'past',count(*) FILTER(WHERE state='past'),'review',count(*) FILTER(WHERE state='review')) FROM classified),
   'matched',(SELECT count(*) FROM filtered),
   'items',coalesce((SELECT jsonb_agg(to_jsonb(s)-'priority' ORDER BY s.priority,CASE WHEN s.state IN ('closed','past') THEN s.pickup_at END DESC NULLS LAST,s.pickup_at,s.id) FROM selected s),'[]'::jsonb)
  ) AS data
 `]);
 const d=(rows as {data:{counts:Record<OwnerShareState,number|string>;matched:number|string;items:Row[]}}[])[0]?.data;
 if(!d||!d.counts||!Array.isArray(d.items))throw Error("Suivi indisponible");
 const counts=Object.fromEntries(OWNER_SHARE_STATES.map(s=>[s,int(d.counts[s])])) as Record<OwnerShareState,number>;
 const items=d.items.map(r=>{
  if(!OWNER_SHARE_STATES.includes(r.state)||!Number.isFinite(+new Date(r.pickup_at))||!Number.isFinite(+new Date(r.expires_at))||typeof r.targeted!=="boolean"||typeof r.withdrawn_late!=="boolean")throw Error("Suivi indisponible");
  return {id:r.id,reference:r.reference,pickupAt:new Date(r.pickup_at),pickup:r.pickup_address,dropoff:r.dropoff_address,state:r.state,
   targeted:r.targeted,commissionBp:int(r.commission_bp),expiresAt:new Date(r.expires_at),withdrawnLate:r.withdrawn_late};
 });
 return {counts,matched:int(d.matched),items};
}
