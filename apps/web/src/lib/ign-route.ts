/** IGN Géoplateforme, réseau BD TOPO OSRM, hors trafic en temps réel. */
export type IgnPoint={lon:number;lat:number};
export async function fetchIgnRoute(from:IgnPoint,to:IgnPoint,fetcher:typeof fetch=fetch):Promise<{distanceM:number;durationS:number;source:"ign"}>{
 const endpoint="https://data.geopf.fr/navigation/itineraire";
 const res=await fetcher(endpoint,{method:"POST",headers:{"content-type":"application/json",accept:"application/json"},signal:AbortSignal.timeout(4500),cache:"no-store",redirect:"error",body:JSON.stringify({resource:"bdtopo-osrm",start:`${from.lon},${from.lat}`,end:`${to.lon},${to.lat}`,profile:"car",optimization:"fastest",distanceUnit:"meter",timeUnit:"second",getSteps:false,getBbox:false,crs:"EPSG:4326"})});
 if(!res.ok)throw Error("IGN indisponible");
 const data=await res.json() as {resource?:unknown;profile?:unknown;optimization?:unknown;distance?:unknown;duration?:unknown;distanceUnit?:unknown;timeUnit?:unknown}|null;
 if(!data||data.resource!=="bdtopo-osrm"||data.profile!=="car"||data.optimization!=="fastest"||data.distanceUnit!=="meter"||data.timeUnit!=="second"||typeof data.distance!=="number"||typeof data.duration!=="number"||!Number.isFinite(data.distance)||!Number.isFinite(data.duration)||data.distance<0||data.duration<0||data.distance>5_000_000||data.duration>259_200)throw Error("Réponse IGN invalide");
 return {distanceM:Math.round(data.distance),durationS:Math.ceil(data.duration),source:"ign"};
}
