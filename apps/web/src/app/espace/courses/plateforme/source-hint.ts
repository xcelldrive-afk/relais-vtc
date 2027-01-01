import { RIDE_PLATFORMS, type RidePlatform } from "@relais/shared";

export type PlatformHint={kind:"none"}|{kind:"ambiguous"}|{kind:"suggested";platform:RidePlatform};
const normalise=(s:string)=>s.normalize("NFKC").trim().toLowerCase().replace(/[\u2010-\u2015]/g,"-").replace(/\s+/g," ");
const names=new Map<string,RidePlatform>();
for(const p of RIDE_PLATFORMS){
 if(p.id==="autre")continue;
 names.set(normalise(p.label),p.id);
 // Le suffixe d'information commerciale n'est jamais un opérateur à lui seul.
 if(p.id==="city_airport_taxis"||p.id==="airports_taxi_transfers")names.set(normalise(p.label.replace(/\s*\(WEBY\)$/i,"")),p.id);
}
const domains:Readonly<Record<string,RidePlatform>>={
 "city-airport-taxis.com":"city_airport_taxis",
 "airportstaxitransfers.com":"airports_taxi_transfers",
 "suntransfers.com":"suntransfers",
 "mytransfers.com":"mytransfers",
 "ziptransfers.com":"ziptransfers",
};
function exactDomain(value:string):string|null{
 // Aucune navigation; seules les chaînes exactes, sans chemin, identifiants, port ou paramètres.
 const m=/^(?:https?:\/\/)?(?:www\.)?([a-z0-9.-]+)\/?$/.exec(value);
 return m?.[1]??null;
}
const sourceHeader=/^(?:plateforme(?: de réservation)?|platform|booking platform|booking source|source de réservation)\s*:\s*(.*)$/;
/** Indice local, jamais une identification certaine ni une sélection automatique.
 * Le texte brut n'est pas conservé par cette fonction. Une mention en corps de message n'est pas une source. */
export function detectPlatformHint(text:unknown):PlatformHint{
 if(typeof text!=="string"||text.length>4000)return {kind:"none"};
 const found=new Set<RidePlatform>();let weby=false,unknownExplicit=false;
 for(const raw of text.split(/\r\n|\n|\r/)){
  const line=normalise(raw);if(!line)continue;
  const header=sourceHeader.exec(line),value=header?header[1]!.trim():line;
  const host=exactDomain(value);
  if(["weby","weby ltd","weby ltd."].includes(value)||host==="weby-ltd.co.uk"){weby=true;continue;}
  const platform=names.get(value)??(host&&Object.hasOwn(domains,host)?domains[host]:undefined);
  if(platform)found.add(platform);
  else if(header&&value)unknownExplicit=true;
 }
 if(found.size>1||(found.size===1&&unknownExplicit))return {kind:"ambiguous"};
 const platform=found.values().next().value;
 if(platform)return {kind:"suggested",platform};
 return weby?{kind:"ambiguous"}:{kind:"none"};
}
