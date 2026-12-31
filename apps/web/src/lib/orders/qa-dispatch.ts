/** Exercices uniquement : données publiques, aucun client, aucun tarif, aucune commande. */
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const qaSlot=(now:number)=>Math.floor(now/900_000);
export function qaConfig(env:Record<string,string|undefined>,now:number){
  const from=Date.parse(env.RELAIS_QA_FROM??""),until=Date.parse(env.RELAIS_QA_UNTIL??"");
  const ids=[...new Set((env.RELAIS_QA_DRIVER_IDS??"").split(",").map(x=>x.trim()).filter(Boolean))];
  const secret=env.RELAIS_QA_DISPATCH_SECRET??"";
  if(!Number.isFinite(now)||!Number.isFinite(from)||!Number.isFinite(until)||until<=from||until-from>24*3600000||now<from||now>=until||ids.length<1||ids.length>50||ids.some(x=>!UUID.test(x))||secret.length<32)return null;
  return {from,until,ids,secret};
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
