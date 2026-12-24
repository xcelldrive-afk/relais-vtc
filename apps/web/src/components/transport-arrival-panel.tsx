"use client";
import { useState } from "react";
import { transportLookupAction } from "@/lib/transport-lookup-action";
import { TRANSPORT_LOCATIONS, type TransportKind, type TransportResult } from "@/lib/transport-types";

const control="min-h-11 w-full rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand";
const messages={disabled:"Source non activée dans le pilote. Tu peux conserver la référence et saisir l’horaire manuellement.",invalid:"Vérifie le numéro, la date et le lieu d’arrivée.",not_found:"Aucun horaire correspondant dans les données disponibles. Ce n’est pas une preuve d’annulation.",ambiguous:"Plusieurs horaires correspondent. Vérifie le billet avant de fixer la prise en charge.",unavailable:"La source est momentanément indisponible. Réessaie plus tard ou vérifie le billet.",quota:"Limite de recherches atteinte. Réessaie plus tard ; aucune requête supplémentaire n’est lancée."} as const;
const display=(s:string)=>s.slice(8,10)+"/"+s.slice(5,7)+" à "+s.slice(11,16);

export function TransportArrivalPanel({date,initialKind="flight",initialNumber="",onReference}:{date:string;initialKind?:TransportKind;initialNumber?:string;onReference?:(value:string)=>boolean}){
 const [kind,setKind]=useState<TransportKind>(initialKind),[number,setNumber]=useState(initialNumber);
 const [day,setDay]=useState(date.slice(0,10)),[departureDate,setDepartureDate]=useState(""),[location,setLocation]=useState<string>(TRANSPORT_LOCATIONS[initialKind][0][0]);
 const [referenceFeedback,setReferenceFeedback]=useState("");
 const [result,setResult]=useState<TransportResult|null>(null),[pending,setPending]=useState(false);
 const clear=()=>{setResult(null);setReferenceFeedback("");};
 const search=async()=>{
  setPending(true);setResult(null);
  try{setResult(await transportLookupAction({kind,number,date:day,location,...(kind==="flight"&&departureDate?{departureDate}:{})}));}
  catch{setResult({status:"unavailable",provider:kind==="flight"?"airlabs":"sncf"});}
  finally{setPending(false);}
 };
 return <section className="rounded-2xl border border-line bg-raised p-4">
  <details open={initialNumber.length>0||undefined}>
   <summary className="cursor-pointer font-semibold text-ink">✦ Horaire de vol ou de train</summary>
   <div className="mt-4 flex flex-col gap-3">
    <p className="text-sm text-muted">Vérifie une arrivée avant la prise en charge. La recherche ne modifie pas la réservation.</p>
    <div role="group" aria-label="Transport" className="grid grid-cols-2 gap-1 rounded-xl bg-sunken p-1">
     {(["flight","train"] as const).map(k=><button key={k} type="button" disabled={pending} aria-pressed={kind===k} onClick={()=>{setKind(k);setLocation(TRANSPORT_LOCATIONS[k][0][0]);setNumber("");clear();}} className={`min-h-11 rounded-lg font-semibold ${kind===k?"bg-raised text-ink":"text-muted"}`}>{k==="flight"?"Vol":"Train SNCF"}</button>)}
    </div>
    <label className="flex flex-col gap-1 text-sm font-semibold">Numéro {kind==="flight"?"de vol":"de train"}<input className={control} disabled={pending} value={number} maxLength={14} onChange={e=>{setNumber(e.target.value.toUpperCase());clear();}} placeholder={kind==="flight"?"AF7501":"8911"} autoComplete="off"/></label>
    <label className="flex flex-col gap-1 text-sm font-semibold">Date d’arrivée (prévue)<input className={control} disabled={pending} type="date" value={day} onChange={e=>{setDay(e.target.value);clear();}}/></label>
    {kind==="flight"&&<label className="flex flex-col gap-1 text-sm font-semibold">Date de départ du vol (si différente)<input className={control} disabled={pending} type="date" max={day} value={departureDate} onChange={e=>{setDepartureDate(e.target.value);clear();}}/><span className="text-xs font-normal text-muted">Pour un vol de nuit, indique la date du décollage sur le billet.</span></label>}
    <label className="flex flex-col gap-1 text-sm font-semibold">{kind==="flight"?"Aéroport d’arrivée":"Gare d’arrivée"}<select className={control} disabled={pending} value={location} onChange={e=>{setLocation(e.target.value);clear();}}>{TRANSPORT_LOCATIONS[kind].map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label>
    <button className="min-h-11 rounded-xl bg-brand px-3 font-semibold text-brand-ink disabled:opacity-50" type="button" disabled={pending||!number.trim()||!day} onClick={search}>{pending?"Recherche…":"Vérifier l’horaire"}</button>
    <div aria-live="polite">
     {result?.status==="found"?<div className="rounded-xl bg-brand-soft p-3 text-sm">
      <p className="font-semibold">{result.provider==="flightbyte"?"FlightByte":result.provider==="airlabs"?"AirLabs":result.provider==="sncf-open-data"?"SNCF Open Data":"SNCF"} · {result.quality==="realtime"?"Horaire actualisé":"Horaire théorique"}</p>
      <p className="mt-1">Prévu : <strong>{display(result.scheduled)}</strong></p>
      {result.estimated&&<p>Estimé : <strong>{display(result.estimated)}</strong></p>}
      {result.actual&&<p>{kind==="train"?"Arrivée effective":"Arrivée effective à la porte"} : <strong>{display(result.actual)}</strong></p>}
      {result.transportStatus&&<p className="font-semibold">{({cancelled:kind==="train"?"Train annulé":"Vol annulé",diverted:"Vol dérouté",delayed:"Vol retardé",arrived:"Arrivé à la porte",en_route:"En vol"} as Record<string,string>)[result.transportStatus]??"Statut à vérifier"}</p>}
      <p className="mt-2 text-xs">Vérifie l’horaire avec le passager avant tout changement. {result.provider==="airlabs"?"Le plan gratuit ne confirme pas le retard ou l’atterrissage.": result.provider==="sncf"||result.provider==="sncf-open-data"?"L’horaire actualisé ne confirme pas l’arrivée effective.":"Les horaires à la porte peuvent encore évoluer."}</p>
     </div>:result&&<p className="rounded-xl bg-sunken p-3 text-sm">{messages[result.status]}</p>}
     {result?.provider==="sncf-open-data"&&<p className="mt-2 text-xs text-muted">Flux pilote de proximité : couverture variable, pas un horaire complet à l’avance. Données <a className="underline" href="https://transport.data.gouv.fr/datasets/horaires-sncf" target="_blank" rel="noreferrer">SNCF Voyageurs</a> sous <a className="underline" href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>.</p>}
    </div>
    {onReference&&<button type="button" disabled={pending||!number.trim()||!day} onClick={()=>{const n=number.trim().toUpperCase().replace(/\s+/g,"");if(!(kind==="flight"?/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/:/^\d{1,6}$/).test(n)){setReferenceFeedback("Numéro invalide.");return;}const saved=onReference(`${kind==="flight"?"Vol":"Train"} ${n} · ${day} · ${TRANSPORT_LOCATIONS[kind].find(([c])=>c===location)?.[1]??location}`);setReferenceFeedback(saved?"Référence ajoutée aux notes.":"Notes pleines : raccourcis-les avant d’ajouter la référence.");}} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold disabled:opacity-50">Ajouter la référence aux notes</button>}
    {referenceFeedback&&<p role="status" className="text-sm text-muted">{referenceFeedback}</p>}
    {kind==="flight"&&<p className="text-xs text-muted">FlightByte : quota gratuit limité. AirLabs, si configuré seul : horaires théoriques à court terme.</p>}
   </div>
  </details>
 </section>;
}
