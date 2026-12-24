import {dateLabels,dueState,type InventoryVehicle,type VehicleDates} from "./vehicle-inventory";
import {vehicleComplianceLabels,vehicleDocumentKinds,type VehicleCompliance,type VehicleDocumentKind,type VehicleComplianceState} from "./vehicle-document-kinds";

export const deadlineViews={all:"Tout",urgent:"Échu ou refusé",soon:"Dans les 30 jours",review:"À vérifier",unavailable:"Non vérifié"} as const;
export const deadlineScopes={all:"Tout mon parc",active:"Référencés",inactive:"Non actifs"} as const;
type Bucket=Exclude<keyof typeof deadlineViews,"all">;
type DeadlineQuery={view:keyof typeof deadlineViews;scope:keyof typeof deadlineScopes};
export type FleetDeadline={vehicle:InventoryVehicle;kind:keyof VehicleDates|VehicleDocumentKind|"documents";source:"declared"|"document";label:string;status:string;date:string|null;bucket:Bucket};
const rank:Record<Bucket,number>={urgent:0,soon:1,review:2,unavailable:3};
const docBuckets:Record<Exclude<VehicleComplianceState,"approved">,Bucket>={missing:"review",uploading:"review",submitted:"review",rejected:"urgent",date_missing:"review",expired:"urgent",expiring:"soon",identity_changed:"review"};
export function parseDeadlineQuery(view:unknown,scope:unknown):DeadlineQuery{
 return {view:typeof view==="string"&&Object.hasOwn(deadlineViews,view)?view as DeadlineQuery["view"]:"all",scope:typeof scope==="string"&&Object.hasOwn(deadlineScopes,scope)?scope as DeadlineQuery["scope"]:"all"};
}
export function buildFleetDeadlines(vehicles:InventoryVehicle[],compliance:VehicleCompliance[]|null,today:string):FleetDeadline[]{
 const states=new Map(compliance?.map(s=>[s.vehicleId,s]));
 const items:FleetDeadline[]=[];
 for(const vehicle of vehicles){
  for(const [kind,label] of Object.entries(dateLabels) as [keyof VehicleDates,string][]){
   const date=vehicle[kind],state=dueState(date,today);
   if(state==="later")continue;
   items.push({vehicle,kind,source:"declared",label,date,bucket:state==="overdue"?"urgent":state==="soon"?"soon":"review",status:state==="overdue"?"Date échue":state==="soon"?(date===today?"Aujourd’hui":"À 30 jours"):"Date à renseigner"});
  }
  const doc=states.get(vehicle.id);
  if(!doc||doc.make!==vehicle.make||doc.model!==vehicle.model||doc.plate!==vehicle.plate||doc.active!==vehicle.active){
   items.push({vehicle,kind:"documents",source:"document",label:"État documentaire",date:null,bucket:"unavailable",status:"État documentaire indisponible"});
   continue;
  }
  for(const kind of Object.keys(vehicleDocumentKinds) as VehicleDocumentKind[]){
   const state=doc.states[kind];
   if(state==="approved")continue;
   items.push({vehicle,kind,source:"document",label:vehicleDocumentKinds[kind],date:null,bucket:docBuckets[state],status:vehicleComplianceLabels[state]});
  }
 }
 return items.sort((a,b)=>rank[a.bucket]-rank[b.bucket]||Number(b.vehicle.active)-Number(a.vehicle.active)||(a.date??"9999").localeCompare(b.date??"9999")||Number(a.source==="document")-Number(b.source==="document")||a.vehicle.id.localeCompare(b.vehicle.id));
}
export function filterFleetDeadlines(items:FleetDeadline[],q:DeadlineQuery){
 return items.filter(x=>(q.scope==="all"||x.vehicle.active===(q.scope==="active"))&&(q.view==="all"||x.bucket===q.view));
}
