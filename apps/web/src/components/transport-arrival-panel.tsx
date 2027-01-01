"use client";
import { useEffect,useState } from "react";
import { TransportDelay } from "./transport-delay";
import { transportLookupAction } from "@/lib/transport-lookup-action";
import { TRANSPORT_LOCATIONS, type TransportKind, type TransportLookupReceipt } from "@/lib/transport-types";
import {formatTransportReference,parseTransportQuery,transportPrefill,type TransportReference} from "@/lib/transport-reference";

const control="min-h-11 w-full rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand";
const messages={disabled:"Recherche automatique pas encore activée. Tu peux conserver la référence et saisir l’horaire manuellement.",invalid:"Vérifie le numéro, la date et le lieu d’arrivée.",not_found:"Aucun horaire correspondant dans les données disponibles. Ce n’est pas une preuve d’annulation.",ambiguous:"Plusieurs horaires correspondent. Vérifie le billet avant de fixer la prise en charge.",unavailable:"La source est momentanément indisponible. Réessaie plus tard ou vérifie le billet.",quota:"Limite de recherches atteinte. Réessaie plus tard ; aucune requête supplémentaire n’est lancée."} as const;
const CONSULTATION_MAX_AGE_MS=120_000;
const display=(s:string)=>s.slice(8,10)+"/"+s.slice(5,7)+" à "+s.slice(11,16);

export function TransportArrivalPanel({date,reference={ambiguous:false},onReference,delayFor}:{date:string;delayFor?:string;reference?:TransportReference;onReference?:(value:string)=>boolean}){
 const initial=transportPrefill(date,reference);
 const [kind,setKind]=useState<TransportKind>(initial.kind),[number,setNumber]=useState(initial.number);
 const [day,setDay]=useState(initial.date),[departureDate,setDepartureDate]=useState(initial.departureDate),[location,setLocation]=useState(initial.location);
 const [referenceFeedback,setReferenceFeedback]=useState("");
 const [result,setResult]=useState<TransportLookupReceipt|null>(null),[pending,setPending]=useState(false);
 const [now,setNow]=useState(0);
 useEffect(()=>{
  if(result?.status!=="found")return;
  const checked=Date.parse(result.checkedAt??"");
  if(!Number.isFinite(checked))return;
  // Horloge locale uniquement : aucune nouvelle requête ni consommation de quota.
  const update=()=>setNow(Date.now());
  const timer=window.setTimeout(update,Math.max(0,checked+CONSULTATION_MAX_AGE_MS-Date.now()));
  document.addEventListener("visibilitychange",update);
  window.addEventListener("focus",update);
  return ()=>{window.clearTimeout(timer);document.removeEventListener("visibilitychange",update);window.removeEventListener("focus",update);};
 },[result]);
 const query=parseTransportQuery({kind,number,date:day,location,...(kind==="flight"&&departureDate?{departureDate}:{})});
 const clear=()=>{setResult(null);setReferenceFeedback("");};
 const search=async()=>{
  if(!query||pending)return;
  setPending(true);setResult(null);
  try{const receipt=await transportLookupAction(query);setNow(Date.now());setResult(receipt);}
  catch{setResult({status:"unavailable",provider:kind==="flight"?"airlabs":"sncf"});}
  finally{setPending(false);}
 };
 return <section className="rounded-2xl border border-line bg-raised p-4">
  <details open={initial.number.length>0||initial.ambiguous||undefined}>
   <summary className="min-h-11 cursor-pointer content-center font-semibold text-ink">Horaire de vol ou de train</summary>
   <div className="mt-4 flex flex-col gap-3">
    <p className="text-sm text-muted">Vérifie une arrivée avant la prise en charge. La recherche ne modifie pas la réservation.</p>
    {initial.ambiguous&&<p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Plusieurs références ou informations contradictoires figurent dans les notes. Vérifie le billet et renseigne le trajet exact.</p>}
    {initial.dateFromPickup&&<p className="text-xs text-muted">La date de prise en charge est préremplie à titre indicatif. Confirme la date d’arrivée sur le billet.</p>}
    <div role="group" aria-label="Transport" className="grid grid-cols-2 gap-1 rounded-xl bg-sunken p-1">
     {(["flight","train"] as const).map(k=><button key={k} type="button" disabled={pending} aria-pressed={kind===k} onClick={()=>{setKind(k);setLocation("");setNumber("");setDepartureDate("");clear();}} className={`min-h-11 rounded-lg font-semibold ${kind===k?"bg-raised text-ink":"text-muted"}`}>{k==="flight"?"Vol":"Train SNCF"}</button>)}
    </div>
    <label className="flex flex-col gap-1 text-sm font-semibold">Numéro {kind==="flight"?"de vol":"de train"}<input className={control} disabled={pending} value={number} maxLength={14} onChange={e=>{setNumber(e.target.value.toUpperCase());clear();}} placeholder={kind==="flight"?"AF7501":"8911"} autoComplete="off"/></label>
    <label className="flex flex-col gap-1 text-sm font-semibold">Date d’arrivée (prévue)<input className={control} disabled={pending} type="date" value={day} onChange={e=>{setDay(e.target.value);clear();}}/></label>
    {kind==="flight"&&<label className="flex flex-col gap-1 text-sm font-semibold">Date de départ du vol (si différente)<input className={control} disabled={pending} type="date" max={day} value={departureDate} onChange={e=>{setDepartureDate(e.target.value);clear();}}/><span className="text-xs font-normal text-muted">Pour un vol de nuit, indique la date du décollage sur le billet.</span></label>}
    <label className="flex flex-col gap-1 text-sm font-semibold">{kind==="flight"?"Aéroport d’arrivée":"Gare d’arrivée"}<select className={control} disabled={pending} value={location} onChange={e=>{setLocation(e.target.value);clear();}}><option value="">Choisir le lieu d’arrivée</option>{TRANSPORT_LOCATIONS[kind].map(([code,label])=><option key={code} value={code}>{label} ({code})</option>)}</select></label>
    {!query&&number.trim()&&<p className="text-xs text-muted">Vérifie le numéro, la date et sélectionne le lieu d’arrivée avant de rechercher.</p>}
    <button className="min-h-11 rounded-xl bg-brand px-3 font-semibold text-brand-ink disabled:opacity-50" type="button" disabled={pending||!query} onClick={search}>{pending?"Recherche…":"Vérifier l’horaire"}</button>
    <div aria-live="polite">
     {result?.status==="found"?<TransportArrivalResult result={result} kind={kind} date={date} delayFor={delayFor} now={now}/>:result&&<p className="rounded-xl bg-sunken p-3 text-sm">{messages[result.status]}</p>}
     {result?.provider==="sncf-open-data"&&<p className="mt-2 text-xs text-muted">Flux de proximité : couverture variable, pas un horaire complet à l’avance. Données <a className="underline" href="https://transport.data.gouv.fr/datasets/horaires-sncf" target="_blank" rel="noreferrer">SNCF Voyageurs</a> sous <a className="underline" href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>.</p>}
    </div>
    {onReference&&<button type="button" disabled={pending||!query} onClick={()=>{if(!query)return;const saved=onReference(formatTransportReference(query));setReferenceFeedback(saved?"Référence complète ajoutée aux notes.":"Notes pleines : raccourcis-les avant d’ajouter la référence.");}} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold disabled:opacity-50">Ajouter la référence complète aux notes</button>}
    {referenceFeedback&&<p role="status" className="text-sm text-muted">{referenceFeedback}</p>}
    {kind==="flight"&&<p className="text-xs text-muted">FlightByte : quota gratuit limité. AirLabs, si configuré seul : horaires théoriques à court terme.</p>}
   </div>
  </details>
 </section>;
}

export function TransportArrivalResult({result,kind,date,delayFor,now}:{result:Extract<TransportLookupReceipt,{status:"found"}>;kind:TransportKind;date:string;delayFor?:string;now:number}){
 const checked=Date.parse(result.checkedAt??"");
 const fresh=Number.isFinite(checked)&&now>=checked&&now-checked<CONSULTATION_MAX_AGE_MS;
 const until=result.actual??result.estimated;
 const suggestDelay=fresh&&result.quality==="realtime"&&result.transportStatus!=="cancelled"&&result.transportStatus!=="diverted"&&!!until&&until>date;
 return <div className="rounded-xl bg-brand-soft p-3 text-sm">
      <p className="font-semibold">{result.provider==="flightbyte"?"FlightByte":result.provider==="airlabs"?"AirLabs":result.provider==="sncf-open-data"?"SNCF Open Data":"SNCF"} · {result.quality==="realtime"?(fresh?"Horaire actualisé":"Horaire à revérifier"):"Horaire théorique"}</p>
      {Number.isFinite(checked)&&<p className="mt-1 text-xs">Source consultée : {new Intl.DateTimeFormat("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"short"}).format(checked)} (Paris). Ce n’est pas l’heure de mise à jour du fournisseur.</p>}
      <p className="mt-1">Prévu : <strong>{display(result.scheduled)}</strong></p>
      {result.estimated&&<p>Estimé : <strong>{display(result.estimated)}</strong></p>}
      {result.actual&&<p>{kind==="train"?"Arrivée effective":"Arrivée effective à la porte"} : <strong>{display(result.actual)}</strong></p>}
      {result.transportStatus&&<p className="font-semibold">{({cancelled:kind==="train"?"Train annulé":"Vol annulé",diverted:"Vol dérouté",delayed:"Vol retardé",arrived:"Arrivé à la porte",en_route:"En vol"} as Record<string,string>)[result.transportStatus]??"Statut à vérifier"}</p>}
      {!fresh&&<p role="status" className="mt-2 text-sm font-semibold">Consultation à renouveler. Vérifie de nouveau l’horaire avant tout changement. Tu peux toujours saisir un retard manuellement.</p>}
      {delayFor&&suggestDelay&&until&&<TransportDelay bookingId={delayFor} until={until}/>}
      <p className="mt-2 text-xs">Vérifie l’horaire avec le passager avant tout changement. {result.provider==="airlabs"?"Le plan gratuit ne confirme pas le retard ou l’atterrissage.": result.provider==="sncf"||result.provider==="sncf-open-data"?"L’horaire actualisé ne confirme pas l’arrivée effective.":"Les horaires à la porte peuvent encore évoluer."}</p>
     </div>;
}
