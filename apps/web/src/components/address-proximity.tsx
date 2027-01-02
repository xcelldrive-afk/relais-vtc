"use client";
import {useEffect,useRef,useState} from "react";
import {approximateOrigin,createProximityGate} from "@/lib/address-consent";
import type {Point} from "@/lib/address-search";
import {Icon} from "./icons";

export function useAddressProximity(disabled=false){
 const gate=useRef(createProximityGate()),[origin,setOrigin]=useState<Point|null>(null);
 const [busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const disable=()=>{gate.current.cancel();setOrigin(null);setBusy(false);setStatus("");};
 useEffect(()=>()=>{gate.current.cancel();},[]);
 useEffect(()=>{if(disabled){gate.current.cancel();setOrigin(null);setBusy(false);setStatus("");}},[disabled]);
 function enable(){
  if(disabled||busy||origin)return;
  if(!navigator.geolocation){setStatus("Position indisponible. Cherchez l’adresse normalement.");return;}
  const token=gate.current.begin();setBusy(true);setStatus("");
  const fail=()=>{if(!gate.current.active(token))return;setOrigin(null);setBusy(false);setStatus("Position indisponible. Cherchez l’adresse normalement.");};
  try{
   navigator.geolocation.getCurrentPosition(({coords})=>{
    if(!gate.current.active(token))return;
    const point=approximateOrigin({lat:coords.latitude,lon:coords.longitude});
    if(!point){fail();return;}
    setOrigin(point);setBusy(false);setStatus("Les adresses proches passent en premier.");
   },fail,{enableHighAccuracy:false,timeout:8000,maximumAge:60000});
  }catch{fail();}
 }
 return {origin:disabled?null:origin,busy,status,enable,disable};
}
type Proximity=ReturnType<typeof useAddressProximity>;
export function AddressProximityControl({proximity,disabled=false}:{proximity:Proximity;disabled?:boolean}){
 return <div className="grid">
  <div className="flex flex-wrap items-center gap-x-3">
   <button type="button" disabled={disabled} onClick={proximity.origin||proximity.busy?proximity.disable:proximity.enable}
    aria-pressed={!!proximity.origin} className="inline-flex min-h-11 items-center gap-2 text-left text-sm font-medium text-brand hover:underline disabled:opacity-60"><Icon name="locate" className="size-4"/>
    {proximity.busy?"Annuler la localisation":proximity.origin?"Ne plus utiliser ma position":"Chercher près de moi"}
   </button>
   {proximity.busy&&<span role="status" className="text-xs text-muted">Localisation…</span>}
   {proximity.status&&<span role="status" className="text-xs text-muted">{proximity.status}</span>}
  </div>
  <details className="text-sm text-muted"><summary className="min-h-9 w-fit cursor-pointer content-center text-xs">Comment ma position est utilisée</summary><p className="pb-2 text-xs leading-relaxed">Votre position, arrondie à environ 100 m, est envoyée au service d’adresses (IGN, ou Google s’il est activé) pour montrer d’abord les lieux proches. Elle n’est pas ajoutée à votre réservation, et c’est toujours vous qui choisissez l’adresse.</p></details>
 </div>;
}
