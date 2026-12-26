import type {PaymentStatus} from "./required-payment";
import type {CommissionPreview} from "./commission-preview";

export type PaymentEvidenceInput={
 state:PaymentStatus;bookingStatus:string;priceCents:number|null;
 attempts:readonly {number:number;state:PaymentStatus;cents:number;paidAt:Date|null;localExpired:boolean}[];
};
export const evidenceLabels={
 multiple_paid:"Plusieurs tentatives sont marquées réglées : ne pas les additionner.",
 paid_missing:"Aucune tentative réglée ne confirme le statut du dossier.",
 amount_mismatch:"Le montant d’une tentative active ou réglée ne concorde pas avec le prix du dossier.",
 event_missing:"Date d’événement de règlement indisponible.",
 other_open:"Une autre tentative est encore ouverte ou à vérifier.",
 local_expiry:"Échéance locale dépassée, clôture Stripe non confirmée.",
 cancelled:"La course est annulée. Le sort d'un éventuel règlement reste à vérifier.",
 event_review:"Un événement est enregistré mais le dossier est à vérifier ; il ne valide pas le règlement.",
 inconsistent:"Les états enregistrés ne permettent pas de conclure.",
} as const;
type Issue=keyof typeof evidenceLabels;

// Contrôle de cohérence sur la projection existante, jamais une confirmation Stripe.
export function paymentEvidence(item:PaymentEvidenceInput){
 const issues=new Set<Issue>(),paid=item.attempts.filter(a=>a.state==="paid");
 if(paid.length>1)issues.add("multiple_paid");
 if(item.state==="paid"&&paid.length===0)issues.add("paid_missing");
 if(item.attempts.some(a=>["paid","pending","review_required"].includes(a.state)&&
     (item.priceCents===null||item.priceCents<=0||a.cents!==item.priceCents)))issues.add("amount_mismatch");
 if(paid.some(a=>a.paidAt===null||!Number.isFinite(a.paidAt.getTime())))issues.add("event_missing");
 if(item.state==="paid"&&item.attempts.some(a=>a.state==="pending"||a.state==="review_required"))issues.add("other_open");
 if(item.attempts.some(a=>a.localExpired))issues.add("local_expiry");
 if(item.bookingStatus==="cancelled"&&item.attempts.length>0)issues.add("cancelled");
 if(item.state==="review_required"&&item.attempts.some(a=>a.paidAt!==null))issues.add("event_review");
 const numbers=item.attempts.map(a=>a.number);
 if(numbers.length>3||new Set(numbers).size!==numbers.length||numbers.some(n=>!Number.isInteger(n)||n<1||n>3)||
    (item.state==="paid"&&!["accepted","en_route","arrived","on_board","completed"].includes(item.bookingStatus))||
    item.attempts.some(a=>a.state==="unavailable"||a.state==="not_required"||a.state==="required"))issues.add("inconsistent");
 return {canReadSplit:item.state==="paid"&&paid.length===1&&issues.size===0,issues:[...issues]};
}

// Les deux lectures sont distinctes : ne jamais afficher un montant qui ne concorde plus.
export function verifyCommissionRead(item:PaymentEvidenceInput,split:CommissionPreview):CommissionPreview{
 if(item.state!=="paid")return {state:"unverified"};
 if(!paymentEvidence(item).canReadSplit)return {state:"review"};
 if(split.state==="unavailable"||split.state==="review")return split;
 if(split.state!=="estimated"&&split.state!=="recorded")return {state:"review"};
 if(split.totalCents-split.waitingCents!==item.priceCents||
   (item.bookingStatus==="completed")!==(split.state==="recorded"))return {state:"review"};
 return split;
}
