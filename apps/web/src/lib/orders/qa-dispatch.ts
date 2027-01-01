import {assertDriverPilotConfig,PILOT_BRANCH} from "../pilot-config";
/** Refus par défaut : même des paramètres QA valides ne suffisent jamais hors du pilote isolé. */
export function qaPilotEnvironment(env:Record<string,string|undefined>):boolean{
  if(env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!==PILOT_BRANCH||env.RELAIS_PILOT!=="1"||env.RELAIS_PILOT_DB_NAME!=="relais_pilote")return false;
  try{assertDriverPilotConfig(env);return true;}catch{return false;}
}
/** Exercices uniquement : données publiques, aucun client, aucun tarif, aucune commande. */
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const qaSlot=(now:number)=>Math.floor(now/900_000);
function parseQaConfig(env:Record<string,string|undefined>){
  if(!qaPilotEnvironment(env))return null;
  const from=Date.parse(env.RELAIS_QA_FROM??""),until=Date.parse(env.RELAIS_QA_UNTIL??"");
  const ids=[...new Set((env.RELAIS_QA_DRIVER_IDS??"").split(",").map(x=>x.trim()).filter(Boolean))];
  const secret=env.RELAIS_QA_DISPATCH_SECRET??"";
  if(!Number.isFinite(from)||!Number.isFinite(until)||until<=from||until-from>24*3600000||ids.length<1||ids.length>50||ids.some(x=>!UUID.test(x))||secret.length<32)return null;
  return {from,until,ids,secret};
}
export function qaConfig(env:Record<string,string|undefined>,now:number){
  const config=parseQaConfig(env);
  return config&&Number.isFinite(now)&&now>=config.from&&now<config.until?config:null;
}
export type QaReadiness={status:"missing"|"invalid";from:null;until:null;driverCount:0}|
  {status:"scheduled"|"open"|"closed";from:number;until:number;driverCount:number};
/** Informations destinées à l’administration : jamais de liste nominative ni de secret. */
export function qaReadiness(env:Record<string,string|undefined>,now:number):QaReadiness{
  const keys=["RELAIS_QA_FROM","RELAIS_QA_UNTIL","RELAIS_QA_DRIVER_IDS","RELAIS_QA_DISPATCH_SECRET"];
  if(keys.every(key=>!env[key]))return {status:"missing",from:null,until:null,driverCount:0};
  const config=parseQaConfig(env);
  if(!config||!Number.isFinite(now))return {status:"invalid",from:null,until:null,driverCount:0};
  return {status:now<config.from?"scheduled":now>=config.until?"closed":"open",from:config.from,until:config.until,driverCount:config.ids.length};
}
const points=[
  {label:"Gare de Nantes",lat:47.2173,lon:-1.5421},
  {label:"Place du Commerce",lat:47.2138,lon:-1.5574},
  {label:"Cité des Congrès",lat:47.2126,lon:-1.5428},
  {label:"Parc des expositions de la Beaujoire",lat:47.2601,lon:-1.5311},
  {label:"Gare de Chantenay",lat:47.1965,lon:-1.5968},
  {label:"Mairie de Doulon",lat:47.2373,lon:-1.5202},
  {label:"Les Machines de l’île",lat:47.2061,lon:-1.5643},
  {label:"Château des ducs de Bretagne",lat:47.2157,lon:-1.5484},
];
export function qaDriverAllowed(env:Record<string,string|undefined>,id:string,now=Date.now()):boolean{return qaConfig(env,now)?.ids.includes(id)===true;}
export function qaScenario(slot:number){const i=((slot%points.length)+points.length)%points.length;return {pickup:points[i]!,dropoff:points[(i+3)%points.length]!,durationS:1800,passengers:1,luggage:1};}
