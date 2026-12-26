import "server-only";
import {withUser} from "@/lib/db";
import {computeSplit} from "@relais/shared";
import {parsePaymentRef} from "./admin-payments";
export type CommissionPreview={state:"unverified"|"review"|"unavailable"}|({state:"estimated"|"recorded";commissionBp:number;platformBp:number;/** Attente facturée, comprise dans totalCents mais pas dans le règlement en ligne. */waitingCents:number}&ReturnType<typeof computeSplit>);
export async function adminCommissionPreview(admin:string,reference:string):Promise<CommissionPreview>{
 const ref=parsePaymentRef(reference);if(!ref)return {state:"unavailable"};
 const [rows]=await withUser(admin,sql=>[sql`SELECT app.admin_commission_preview(${ref}) AS data`]);
 return parseCommissionPreview(rows[0]?.data);
}

function parseCommissionPreview(r:Record<string,unknown>|null|undefined):CommissionPreview{
 if(r===null)return {state:"unavailable"};
 if(!r||typeof r!=="object")throw Error("Répartition indisponible");
 if(r.state==="unverified"||r.state==="review")return {state:r.state};
 if(r.state!=="estimated"&&r.state!=="recorded")throw Error("Répartition indisponible");
 if(typeof r.platform_bp!=="number"||![0,500,1500].includes(r.platform_bp)||typeof r.total_cents!=="number"||!Number.isSafeInteger(r.total_cents)||r.total_cents<50||r.total_cents>1000000||typeof r.commission_bp!=="number"||!Number.isSafeInteger(r.commission_bp))throw Error("Répartition incohérente");
 const s=computeSplit({totalCents:r.total_cents,platformFeeBp:r.platform_bp,sharerCommissionBp:r.commission_bp});
 if(s.stripeCents!==r.stripe_cents||s.platformCents!==r.platform_cents||s.sharerCents!==r.sharer_cents||s.driverCents!==r.driver_cents)throw Error("Répartition incohérente");
 const waiting=r.waiting_cents??0;
 if(typeof waiting!=="number"||!Number.isSafeInteger(waiting)||waiting<0||waiting>=r.total_cents)throw Error("Répartition incohérente");
 return {state:r.state,waitingCents:waiting,commissionBp:r.commission_bp,platformBp:r.platform_bp,...s};
}
/** Les contrôles du registre de la page courante en une lecture admin bornée. */
export async function adminCommissionPreviews(admin:string,refs:readonly string[]):Promise<Record<string,CommissionPreview>>{
 const unique=[...new Set(refs.map(parsePaymentRef).filter((ref):ref is string=>ref!==null))].slice(0,30);
 const result:Record<string,CommissionPreview>=Object.fromEntries(unique.map(ref=>[ref,{state:"unavailable"}]));
 if(!unique.length)return result;
 try{
  const [rows]=await withUser(admin,sql=>[sql`SELECT r.reference, app.admin_commission_preview(r.reference) AS data FROM unnest(${unique}::text[]) AS r(reference)`]);
  const seen=new Set<string>();
  for(const row of rows){
   const ref=parsePaymentRef(row.reference);
   if(!ref||!Object.hasOwn(result,ref))continue;
   if(seen.has(ref)){result[ref]={state:"unavailable"};continue;}
   seen.add(ref);
   try{result[ref]=parseCommissionPreview(row.data);}catch{result[ref]={state:"unavailable"};}
  }
 }catch{/* La lecture du registre est indisponible ; ne pas effacer l’état du règlement. */}
 return result;
}
