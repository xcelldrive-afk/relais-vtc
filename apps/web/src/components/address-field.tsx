"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { isGoogleSuggestion, type Point, type Suggestion, type Place } from "@/lib/address-search";
import { addressSearchScope, decodeAddressResponse, decodePlace } from "@/lib/address-consent";
import { addressEnterAction } from "@/lib/address-keyboard";
import { AddressProximityControl, useAddressProximity } from "./address-proximity";
import { asPlace, savedFor, type SavedPlace } from "@/lib/saved-places";
export type { Place };

type SearchResult={scope:string;places:Suggestion[];provider:"google"|"ign"|null;error:string|null;approx?:boolean;loading:boolean;token:string|null};

/** Champ d'adresse : suggestions et sélection explicite, sans géolocalisation automatique. */
export function AddressField({
 label,value,onSelect,initialText,warning,deferInitialSearch=false,sharedOrigin,near,saved,disabled=false,
}:{
 label:string;value:Place|null;onSelect:(p:Place|null)=>void;
 initialText?:string;warning?:boolean;deferInitialSearch?:boolean;
 /** Si fourni par le trajet, départ et arrivée partagent le même consentement. */
 sharedOrigin?:Point|null;disabled?:boolean;
 /** L’autre lieu du trajet : « la gare » ou une rue sans ville est cherchée de ce côté. */
 near?:Point|null;
 /** Adresses enregistrées du passager : proposées tant que le champ n’est pas rempli. */
 saved?:readonly SavedPlace[];
}){
 const id=useId(),input=useRef<HTMLInputElement>(null);
 const localProximity=useAddressProximity(disabled||sharedOrigin!==undefined);
 const origin=disabled?null:sharedOrigin!==undefined?sharedOrigin:localProximity.origin;
 const [text,setText]=useState(value?.label??initialText??"");
 const [searchReady,setSearchReady]=useState(!deferInitialSearch);
 const [search,setSearch]=useState<SearchResult|null>(null);
 const [open,setOpen]=useState(false),[active,setActive]=useState(-1);
 const [ignOnly,setIgnOnly]=useState(false),[revision,setRevision]=useState(0),[resolving,setResolving]=useState(false);
 const ctrl=useRef<AbortController|null>(null),detailCtrl=useRef<AbortController|null>(null),session=useRef<string|null>(null);
 const selection=useRef(0),mounted=useRef(true),focused=useRef(false),dismissed=useRef(false);
 const blurTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const list=useRef<HTMLUListElement>(null);
 useEffect(()=>{
  if(!open||active<0||!list.current)return;
  const box=list.current, option=box.querySelector<HTMLElement>(`[id="${id}-option-${active}"]`);
  if(!option)return;
  const a=option.getBoundingClientRect(),b=box.getBoundingClientRect();
  if(a.top<b.top)box.scrollTop+=a.top-b.top;
  else if(a.bottom>b.bottom)box.scrollTop+=a.bottom-b.bottom;
 },[open,active,id]);
 const cancelDetail=useCallback(()=>{detailCtrl.current?.abort();selection.current++;setResolving(false);},[]);
 const q=text.trim(),canSearch=!disabled&&searchReady&&q.length>=3&&q.length<=200&&!(value&&value.label===text);
 const nearLat=near?.lat,nearLon=near?.lon;
 const scope=addressSearchScope(q,origin,ignOnly)+":"+revision+":"+(nearLat??"")+","+(nearLon??"");
 const current=canSearch&&search?.scope===scope?search:null;
 const places=current?.places??[];
 const mine=saved?.length&&!value&&!disabled?savedFor(text,saved).slice(0,6):[];
 const error=current?.error??null;
 const loading=canSearch&&(!current||current.loading)&&!resolving;
 const selected=!!value&&value.label===text,visible=open&&places.length>0&&!disabled&&!resolving;
 useEffect(()=>{
  mounted.current=true;
  return ()=>{mounted.current=false;ctrl.current?.abort();detailCtrl.current?.abort();if(blurTimer.current)clearTimeout(blurTimer.current);};
 },[]);
 // A new position or revocation begins a fresh Places session; no old suggestions survive.
 useEffect(()=>{session.current=null;ctrl.current?.abort();cancelDetail();},[origin?.lat,origin?.lon,cancelDetail]);
 useEffect(()=>{
  if(!canSearch){ctrl.current?.abort();return;}
  const request=new AbortController();ctrl.current?.abort();ctrl.current=request;
  setSearch({scope,places:[],provider:null,error:null,loading:true,token:null});setOpen(false);setActive(-1);
  const t=setTimeout(async()=>{
   try{
    if(!session.current&&typeof globalThis.crypto?.randomUUID==="function")session.current=crypto.randomUUID();
    const token=session.current;
    const res=await fetch("/api/adresses",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",
      body:JSON.stringify({q,...(origin?{origin}:{}),...(nearLat!==undefined&&nearLon!==undefined?{near:{lat:nearLat,lon:nearLon}}:{}),...(token?{sessionToken:token}:{}),ignOnly}),signal:request.signal});
    const data=decodeAddressResponse(await res.json(),!!origin);
    if(request.signal.aborted||!mounted.current)return;
    const replyError=res.ok?data.error:data.error??"Recherche d’adresses indisponible";
    setSearch({scope,...data,places:replyError?[]:data.places,error:replyError,loading:false,token});
    setOpen(focused.current&&!dismissed.current);setActive(-1);
   }catch{
    if(!request.signal.aborted&&mounted.current)setSearch({scope,places:[],provider:null,error:"Recherche d’adresses indisponible",loading:false,token:null});
   }
  },350);
  return ()=>{clearTimeout(t);request.abort();cancelDetail();};
 // The scope is a value key, including consent, the text and explicit retry.
 },[canSearch,scope,q,origin,nearLat,nearLon,ignOnly,cancelDetail]);

 async function choose(p:Suggestion){
  if(disabled||resolving||!current||!places.includes(p))return;
  ctrl.current?.abort();setOpen(false);setActive(-1);
  if(!isGoogleSuggestion(p)){
   const place=decodePlace(p);if(!place)return;
   setText(place.label);setSearch(null);session.current=null;onSelect(place);return;
  }
  const attempt=++selection.current,request=new AbortController();
  detailCtrl.current?.abort();detailCtrl.current=request;setResolving(true);
  try{
   if(!current.token)throw Error();
   const res=await fetch("/api/adresses",{method:"PUT",headers:{"Content-Type":"application/json"},cache:"no-store",
    body:JSON.stringify({placeId:p.placeId,sessionToken:current.token}),signal:request.signal});
   const data=await res.json() as {place?:unknown};
   if(!mounted.current||request.signal.aborted||selection.current!==attempt)return;
   const place=decodePlace(data?.place);
   if(!res.ok||!place)throw Error();
   session.current=null;setSearch(null);setText(place.label);onSelect(place);
  }catch{
   if(mounted.current&&!request.signal.aborted&&selection.current===attempt){
    session.current=null;setIgnOnly(true);setRevision(n=>n+1);setSearch(null);
    input.current?.focus();
   }
  }finally{if(mounted.current&&selection.current===attempt)setResolving(false);}
 }
 function chooseSaved(s:SavedPlace){
  selection.current++;ctrl.current?.abort();detailCtrl.current?.abort();setResolving(false);setOpen(false);setActive(-1);
  setText(s.label);setSearch(null);session.current=null;onSelect(asPlace(s));input.current?.focus();
 }
 function retry(){
  dismissed.current=false;input.current?.focus();setRevision(n=>n+1);
 }
 return <div className="relative min-w-0">
  {sharedOrigin===undefined&&<div className="mb-3"><AddressProximityControl proximity={localProximity} disabled={disabled||resolving}/></div>}
  <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-muted">{label}
    {warning&&<span className="ml-2 rounded-md bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-ink">À vérifier</span>}
  </label>
  <input ref={input} id={id} role="combobox" aria-expanded={visible} aria-controls={visible?`${id}-list`:undefined}
    aria-autocomplete="list" aria-activedescendant={visible&&places[active]?`${id}-option-${active}`:undefined}
    aria-describedby={`${id}-hint ${id}-status`} aria-busy={loading||resolving}
    autoComplete="off" maxLength={200} disabled={disabled} value={text} placeholder="Adresse, gare, hôtel…"
    onChange={e=>{
     selection.current++;ctrl.current?.abort();detailCtrl.current?.abort();setResolving(false);setSearch(null);setOpen(false);setActive(-1);
     dismissed.current=false;setIgnOnly(false);if(e.target.value.trim().length<3)session.current=null;
     setSearchReady(true);setText(e.target.value);if(value)onSelect(null);
    }}
    onFocus={()=>{focused.current=true;dismissed.current=false;if(blurTimer.current)clearTimeout(blurTimer.current);setSearchReady(true);if(places.length)setOpen(true);}}
    onBlur={()=>{focused.current=false;blurTimer.current=setTimeout(()=>setOpen(false),120);}}
    onKeyDown={e=>{
     if(e.nativeEvent.isComposing)return;
     if(e.key==="Escape"){dismissed.current=true;setOpen(false);setActive(-1);return;}
     if(e.key==="Enter"){
      const action=addressEnterAction({selected,visible,active,count:places.length,resolving,disabled,composing:e.nativeEvent.isComposing});
      if(action==="native")return;
      e.preventDefault();
      if(action==="choose")void choose(places[active]!);
      if(action==="open"){dismissed.current=false;setOpen(true);setActive(0);}
      return;
     }
     if(!places.length||resolving)return;
     if(e.key==="ArrowDown"){e.preventDefault();dismissed.current=false;setOpen(true);setActive(a=>Math.min(a+1,places.length-1));}
     else if(e.key==="ArrowUp"){e.preventDefault();dismissed.current=false;setOpen(true);setActive(a=>Math.max(a-1,0));}
    }}
    className={`min-h-12 w-full rounded-xl border bg-raised px-4 text-base outline-none focus:border-brand disabled:opacity-60 ${warning?"border-accent":"border-line"}`}
  />
  <p id={`${id}-hint`} className="mt-1 text-xs text-muted">{selected?"Adresse sélectionnée.":q.length<3?"Saisissez au moins 3 caractères, puis choisissez une adresse.":"Sélectionnez une adresse dans les suggestions."}</p>
  {mine.length>0&&<div role="group" aria-label={`${label} : mes adresses`} className="mt-2 flex flex-wrap gap-2">{mine.map(s=>
    <button key={s.id} type="button" onMouseDown={e=>e.preventDefault()} onClick={()=>chooseSaved(s)} title={s.label} className="relais-action min-h-11 max-w-full truncate rounded-full border border-line bg-raised px-4 text-sm font-medium hover:bg-sunken">{s.name}</button>)}</div>}
  <div id={`${id}-status`} aria-live="polite" className="mt-1 grid gap-1">
    {resolving?<p className="text-xs text-muted">Vérification du lieu…</p>:loading?<p className="text-xs text-muted">{ignOnly?"Recherche de secours IGN…":"Recherche d’adresses…"}</p>:
    error?<div className="rounded-lg bg-accent-soft px-3 py-2 text-sm"><p>{error}</p><button type="button" onClick={retry} disabled={disabled} className="min-h-11 font-bold text-brand underline">Réessayer</button></div>:
    current&&current.places.length===0?<p className="text-xs text-muted">Aucune adresse trouvée. Écrivez le numéro, la rue et la ville.</p>:
    current?.approx?<p className="text-sm text-muted">Lieu exact non trouvé. Écrivez le numéro, la rue et la ville.</p>:
    current?.provider==="ign"&&ignOnly?<p className="text-xs text-muted">Suggestions de secours IGN</p>:null}
    {visible&&!loading&&<span className="sr-only">{places.length} suggestion{places.length>1?"s":""} disponible{places.length>1?"s":""}. Utilisez les flèches pour choisir.</span>}
  </div>
  {visible&&<ul ref={list} id={`${id}-list`} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-line bg-raised shadow-lg">
    {places.map((p,i)=><li key={isGoogleSuggestion(p)?p.placeId:JSON.stringify([p.label,p.lat,p.lon])} id={`${id}-option-${i}`} role="option" aria-selected={i===active}
      onMouseDown={e=>e.preventDefault()} onClick={()=>void choose(p)}
      className={`min-h-12 cursor-pointer break-words px-4 py-3 text-[15px] ${i===active?"bg-brand-soft":"hover:bg-sunken"}`}>
      <span>{p.label}</span>{origin&&p.distanceMeters!==undefined&&<span className="ml-2 text-xs text-muted">{p.distanceMeters<1000?`${p.distanceMeters} m`:`${(p.distanceMeters/1000).toFixed(1).replace(".",",")} km`} à vol d’oiseau</span>}
    </li>)}
    {places.some(isGoogleSuggestion)&&<li role="presentation" className="border-t border-line px-4 py-2 text-right text-xs font-medium text-muted">Google Maps</li>}
   </ul>}
 </div>;
}
