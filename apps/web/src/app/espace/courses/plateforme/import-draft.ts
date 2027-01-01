import { isRidePlatform, OPTION_LABELS, parisLocalToUtc, RETURN_NOTE, type DraftField, type OptionKind, type RideDraft } from "@relais/shared";

export type PlatformImport = {
 platform:string;platformRef:string;amount:string;fromText:string;toText:string;pickupAt:string;
 passengers:number|null;luggage:number|null;vehicle:RideDraft["vehicleCategory"];passengerName:string;passengerPhone:string;notes:string;
 warnings:string[];separateRide:boolean;
};
const fieldLabels:Record<DraftField,string>={
 pickupAt:"Date et heure",pickupAddress:"Départ",dropoffAddress:"Arrivée",passengers:"Passagers",luggage:"Bagages",
 flightNumber:"Numéro de vol",trainNumber:"Numéro de train",options:"Options et sièges",clientName:"Nom du passager",clientPhone:"Téléphone",vehicleCategory:"Catégorie de véhicule",
};

/** Une lecture remplace le brouillon, au lieu de fusionner des données de deux clients.
 * Ni le montant NET ni la référence fournisseur ne sont estimés par le lecteur de demandes. */
export function preparePlatformImport(d:RideDraft):PlatformImport|null{
 if(!d.isRideRequest)return null;
 const separateRide=!!d.group||d.returnAt!==undefined||(d.notes??"").includes(RETURN_NOTE);
 const warnings=new Set<string>();
 for(const field of d.uncertain)warnings.add(fieldLabels[field]+" à vérifier.");
 if(!d.pickupAt)warnings.add("Date et heure non renseignées.");
 if(!d.pickupAddress)warnings.add("Départ non renseigné.");
 if(!d.dropoffAddress)warnings.add("Arrivée non renseignée.");
 if(!d.clientName)warnings.add("Nom du passager non renseigné.");
 if(d.passengers===null)warnings.add("Nombre de passagers non renseigné.");
 if(d.luggage===null)warnings.add("Nombre de bagages non renseigné : zéro n’est pas présumé.");
 if(d.group)warnings.add(`Groupe de ${d.group.people} personnes : prépare une fiche par véhicule, avec sa propre référence et son montant.`);
 if(d.returnAt!==undefined||(d.notes??"").includes(RETURN_NOTE))warnings.add("Un retour est demandé : prépare un dossier distinct pour chaque trajet.");
 const options=(Object.entries(d.options) as [OptionKind,number][]).map(([kind,n])=>n>1?`${OPTION_LABELS[kind]} × ${n}`:OPTION_LABELS[kind]);
 const choices=d.optionChoices.map(group=>group.map(k=>OPTION_LABELS[k]).join(" ou "));
 if(choices.length)warnings.add("Choix de siège ou d’option à confirmer avec la plateforme.");
 const notes=[d.flightNumber&&`Vol ${d.flightNumber}`,d.trainNumber&&`Train ${d.trainNumber}`,options.length&&options.join(", "),...choices.map(x=>`À vérifier : ${x}`),d.notes].filter(Boolean).join(" · ");
 if(notes.length>500)warnings.add("Les notes dépassent 500 caractères : raccourcis-les sans perdre les informations essentielles.");
 return {platform:"",platformRef:"",amount:"",fromText:d.pickupAddress??"",toText:d.dropoffAddress??"",pickupAt:d.pickupAt??"",
 passengers:d.group?null:d.passengers,luggage:d.group?null:d.luggage,vehicle:d.vehicleCategory,passengerName:d.clientName??"",passengerPhone:d.clientPhone??"",notes,warnings:[...warnings],separateRide};
}

export type PlatformReadiness={platform:string;platformRef:string;from:boolean;to:boolean;pickupAt:string;passengers:number|null;luggage:number|null;passengerName:string;amountCents:number|null;notes:string;imported:boolean;reviewed:boolean};
const integer=(n:number|null,min:number,max:number)=>n!==null&&Number.isSafeInteger(n)&&n>=min&&n<=max;
/** Complétude côté interface ; le serveur contrôle indépendamment le prix, les champs et les droits. */
export function platformRideReady(v:PlatformReadiness):boolean{
 return isRidePlatform(v.platform)&&v.platformRef.trim().length>=1&&v.platformRef.trim().length<=60&&v.from&&v.to&&
   v.pickupAt.length===16&&!!parisLocalToUtc(v.pickupAt)&&integer(v.passengers,1,8)&&integer(v.luggage,0,12)&&
   v.passengerName.trim().length>=2&&v.passengerName.trim().length<=120&&integer(v.amountCents,100,1_000_000)&&v.notes.length<=500&&(!v.imported||v.reviewed);
}
