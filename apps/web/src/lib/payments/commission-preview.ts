import "server-only";
import {withUser} from "@/lib/db";
import {computeSplit} from "@relais/shared";
import {parsePaymentRef} from "./admin-payments";
export type CommissionPreview={state:"unverified"|"review"|"unavailable"}|({state:"estimated"|"recorded";commissionBp:number;platformBp:number}&ReturnType<typeof computeSplit>);
export async function adminCommissionPreview(admin:string,reference:string):Promise<CommissionPreview>{
 const ref=parsePaymentRef(reference);if(!ref)return {state:"unavailable"};
 const [rows]=await withUser(admin,sql=>[sql`SELECT app.admin_commission_preview(${ref}) AS data`]);
 const r=rows[0]?.data;if(r===null)return {state:"unavailable"};
 if(!r||typeof r!=="object")throw Error("Répartition indisponible");
 if(r.state==="unverified"||r.state==="review")return {state:r.state};
 if(r.state!=="estimated"&&r.state!=="recorded")throw Error("Répartition indisponible");
 if(![0,500,1500].includes(r.platform_bp)||!Number.isSafeInteger(r.total_cents)||r.total_cents<50||r.total_cents>1000000||!Number.isSafeInteger(r.commission_bp))throw Error("Répartition incohérente");
 const s=computeSplit({totalCents:r.total_cents,platformFeeBp:r.platform_bp,sharerCommissionBp:r.commission_bp});
 if(s.stripeCents!==r.stripe_cents||s.platformCents!==r.platform_cents||s.sharerCents!==r.sharer_cents||s.driverCents!==r.driver_cents)throw Error("Répartition incohérente");
 return {state:r.state,commissionBp:r.commission_bp,platformBp:r.platform_bp,...s};
}
