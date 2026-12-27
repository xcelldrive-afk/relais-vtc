export type PaymentStatus="not_required"|"required"|"pending"|"paid"|"expired"|"failed"|"review_required"|"unavailable";
const labels:Record<PaymentStatus,string>={
 not_required:"",required:"En attente de règlement",pending:"Règlement en cours",
 paid:"Règlement de test validé",expired:"Règlement expiré",failed:"Règlement échoué",
 review_required:"Règlement à vérifier",unavailable:"Validation indisponible",
};
export function paymentStatus(value:unknown):PaymentStatus{
 return typeof value==="string"&&Object.hasOwn(labels,value)?value as PaymentStatus:"unavailable";
}
export const paymentLabel=(state:PaymentStatus)=>labels[state];
export const paymentBlocksDeparture=(state:PaymentStatus)=>state!=="paid"&&state!=="not_required";
