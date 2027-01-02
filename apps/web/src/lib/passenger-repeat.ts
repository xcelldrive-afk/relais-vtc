/** A shortcut is available only for a completed ride from the first page of
 * the authenticated history. The destination rechecks ownership and status. */
export type RepeatCandidate={reference:string;pickupAt:Date;status:string;pickup:string;dropoff:string;replacementReference?:string};
type RepeatSpotlight={reference:string;pickup:string;dropoff:string;pickupAt:Date;outboundHref:string;returnHref:string};
const validAddress=(value:string)=>typeof value==="string"&&value.trim().length>=3&&value.trim().length<=200;
export function selectRepeatSpotlight(items:readonly RepeatCandidate[]):RepeatSpotlight|null{
 const item=items.filter(i=>i.status==="completed"&&!i.replacementReference&&/^RV-\d{4}-\d{6}$/.test(i.reference)&&Number.isFinite(i.pickupAt.getTime())&&validAddress(i.pickup)&&validAddress(i.dropoff))
  .sort((a,b)=>b.pickupAt.getTime()-a.pickupAt.getTime()||a.reference.localeCompare(b.reference))[0];
 if(!item)return null;
 const outboundHref="/passager/courses/reprendre?reference="+encodeURIComponent(item.reference)+"&page=1";
 return {reference:item.reference,pickup:item.pickup.trim(),dropoff:item.dropoff.trim(),pickupAt:item.pickupAt,outboundHref,returnHref:outboundHref+"&sens=retour"};
}
