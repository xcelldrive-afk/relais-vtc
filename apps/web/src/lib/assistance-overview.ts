import "server-only";
import {toParisLocal} from "@relais/shared";
import {withUser} from "@/lib/db";

export const assistanceViews={all:"Toutes",review:"À vérifier",late:"Échéance passée",due:"À 7 jours",pending:"À échéance",planned:"À préparer",underway:"En cours",paid:"Paiement noté",closed:"Closes"} as const;
type View=keyof typeof assistanceViews;
type Bucket=Exclude<View,"all">;
type Query={view:View;page:number};
export const ASSISTANCE_PAGE_SIZE=20;
export const ASSISTANCE_LIMIT=500;
export type AssistanceMissionRow={bookingId:string;reference:string;company:string;fileNumber:string;pickupAt:Date;status:string;totalCents:number|null;driver:string|null;completedAt:Date|null;dueOn:string|null;paidOn:string|null};
export type ClassifiedMission={mission:AssistanceMissionRow;bucket:Bucket;reason:string};
type MoneySummary={count:number;knownCount:number;knownCents:number};
type CompanySummary=MoneySummary&{company:string;late:number};
const rank:Record<Bucket,number>={review:0,late:1,due:2,underway:3,planned:4,pending:5,paid:6,closed:7};
const day=(now:Date)=>toParisLocal(now).slice(0,10);
const validDay=(v:string|null):v is string=>{if(!v||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const t=new Date(v+"T00:00:00Z");return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===v;};
const validAmount=(v:number|null):v is number=>v!==null&&Number.isSafeInteger(v)&&v>=100&&v<=1_000_000;
export function parseAssistanceAmount(raw:unknown):number|null{
 const amount=typeof raw==="number"||typeof raw==="string"&&/^\d+$/.test(raw)?Number(raw):null;
 return validAmount(amount)?amount:null;
}
const finiteDate=(v:Date|null):v is Date=>v!==null&&Number.isFinite(v.getTime());
const diffDays=(a:string,b:string)=>(Date.parse(a+"T00:00:00Z")-Date.parse(b+"T00:00:00Z"))/86400000;
export function parseAssistanceQuery(view:unknown,p:unknown):Query{
 return {view:typeof view==="string"&&Object.hasOwn(assistanceViews,view)?view as View:"all",page:typeof p==="string"&&/^\d{1,4}$/.test(p)?Math.max(1,Number(p)):1};
}
export function classifyMission(m:AssistanceMissionRow,now:Date):ClassifiedMission{
 const item=(bucket:Bucket,reason:string):ClassifiedMission=>({mission:m,bucket,reason});
 const today=day(now);
 if(!finiteDate(m.pickupAt))return item("review","Prise en charge non vérifiable");
 if(m.paidOn!==null&&(!validDay(m.paidOn)||m.paidOn>today||m.status!=="completed"))return item("review","Saisie de paiement incohérente");
 if(["cancelled","no_show"].includes(m.status))return item("closed","Aucun règlement présumé ; vérifier les éventuels frais");
 if(!validAmount(m.totalCents))return item("review","Montant accordé à vérifier");
 if(m.status==="completed"){
  if(!finiteDate(m.completedAt)||m.completedAt>now)return item("review","Date de clôture à vérifier");
  if(!validDay(m.dueOn)||m.dueOn<day(m.completedAt))return item("review","Échéance de règlement à vérifier");
  if(m.paidOn)return item("paid","Date de paiement saisie, rapprochement non vérifié");
  const days=diffDays(m.dueOn,today);
  return days<0?item("late","Échéance calculée passée, aucun paiement noté"):days<=7?item("due",days===0?"Échéance aujourd’hui":"Échéance dans les 7 jours"):item("pending","Échéance à venir, aucun paiement noté");
 }
 if(m.completedAt!==null||m.dueOn!==null)return item("review","État de clôture à vérifier");
 if(["en_route","arrived","on_board"].includes(m.status))return item("underway","Mission engagée d’après le statut enregistré");
 if(["draft","quoted","confirmed","accepted"].includes(m.status)){
  return m.pickupAt<now?item("review","Horaire prévu dépassé ; vérifier le dossier, retard non confirmé"):item("planned","Départ prévu, disponibilité non confirmée par ce tableau");
 }
 return item("review","Statut non reconnu");
}
export function makeAssistanceOverview(missions:AssistanceMissionRow[],q:Query,now:Date){
 const counts=Object.fromEntries(Object.keys(assistanceViews).map(v=>[v,0])) as Record<View,number>;
 const unpaid:MoneySummary={count:0,knownCount:0,knownCents:0};
 const groups=new Map<string,CompanySummary>();
 const classified=missions.map(m=>classifyMission(m,now));
 for(const item of classified){
  const m=item.mission;counts.all++;counts[item.bucket]++;
  if(m.status==="completed"&&m.paidOn===null){
   const group=groups.get(m.company)??{company:m.company,count:0,knownCount:0,knownCents:0,late:0};
   unpaid.count++;group.count++;
   if(validAmount(m.totalCents)){unpaid.knownCount++;group.knownCount++;unpaid.knownCents+=m.totalCents;group.knownCents+=m.totalCents;}
   if(validDay(m.dueOn)&&finiteDate(m.completedAt)&&m.completedAt<=now&&m.dueOn>=day(m.completedAt)&&m.dueOn<day(now))group.late++;
   groups.set(m.company,group);
  }
 }
 const filtered=classified.filter(x=>q.view==="all"||x.bucket===q.view).sort((a,b)=>{
  const ax=finiteDate(a.mission.pickupAt)?a.mission.pickupAt.getTime():0,bx=finiteDate(b.mission.pickupAt)?b.mission.pickupAt.getTime():0;
  return rank[a.bucket]-rank[b.bucket]||(a.mission.dueOn??"9999").localeCompare(b.mission.dueOn??"9999")||(["paid","closed"].includes(a.bucket)?bx-ax:ax-bx)||a.mission.bookingId.localeCompare(b.mission.bookingId);
 });
 const maxPage=Math.max(1,Math.ceil(filtered.length/ASSISTANCE_PAGE_SIZE)),page=Math.min(q.page,maxPage);
 return {counts,unpaid,companies:[...groups.values()].sort((a,b)=>b.late-a.late||b.count-a.count||a.company.localeCompare(b.company,"fr")),items:filtered.slice((page-1)*ASSISTANCE_PAGE_SIZE,page*ASSISTANCE_PAGE_SIZE),matched:filtered.length,page,maxPage,capped:missions.length>=ASSISTANCE_LIMIT,checkedOn:day(now)};
}
export type AssistanceOverview=ReturnType<typeof makeAssistanceOverview>;
export async function readAssistanceOverview(admin:string,q:Query,now=new Date()):Promise<AssistanceOverview>{
 const [rows]=await withUser(admin,sql=>[sql`SELECT booking_id, reference, company_name, file_number, pickup_at, status, total_cents, driver_company, completed_at, due_on::text AS due_on, paid_on::text AS paid_on FROM app.admin_list_missions()`]);
 const missions=rows.map(r=>{
  if(typeof r.booking_id!=="string"||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).test(r.booking_id)||typeof r.reference!=="string"||typeof r.company_name!=="string"||typeof r.file_number!=="string"||typeof r.status!=="string"||!(r.driver_company===null||typeof r.driver_company==="string"))throw Error("Mission indisponible");
  return {bookingId:r.booking_id,reference:r.reference,company:r.company_name,fileNumber:r.file_number,pickupAt:new Date(r.pickup_at??NaN),status:r.status,totalCents:parseAssistanceAmount(r.total_cents),driver:r.driver_company,completedAt:r.completed_at===null?null:new Date(r.completed_at),dueOn:r.due_on===null?null:String(r.due_on),paidOn:r.paid_on===null?null:String(r.paid_on)};
 });
 return makeAssistanceOverview(missions,q,now);
}
