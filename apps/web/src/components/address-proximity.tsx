"use client";
import {useEffect,useRef,useState} from "react";
import {approximateOrigin,createProximityGate} from "@/lib/address-consent";
import type {Point} from "@/lib/address-search";

export function useAddressProximity(disabled=false){
 const gate=useRef(createProximityGate()),[origin,setOrigin]=useState<Point|null>(null);
 const [busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const disable=()=>{gate.current.cancel();setOrigin(null);setBusy(false);setStatus("");};
 useEffect(()=>()=>{gate.current.cancel();},[]);
 useEffect(()=>{if(disabled){gate.current.cancel();setOrigin(null);setBusy(false);setStatus("");}},[disabled]);
 function enable(){
  if(disabled||busy||origin)return;
  if(!navigator.geolocation){setStatus("Position indisponible. La recherche classique reste possible.");return;}
  const token=gate.current.begin();setBusy(true);setStatus("");
  const fail=()=>{if(!gate.current.active(token))return;setOrigin(null);setBusy(false);setStatus("Position non disponible. La recherche classique reste possible.");};
  try{
   navigator.geolocation.getCurrentPosition(({coords})=>{
    if(!gate.current.active(token))return;
    const point=approximateOrigin({lat:coords.latitude,lon:coords.longitude});
    if(!point){fail();return;}
    setOrigin(point);setBusy(false);setStatus("Proximité activée");
   },fail,{enableHighAccuracy:false,timeout:8000,maximumAge:60000});
  }catch{fail();}
 }
 return {origin:disabled?null:origin,busy,status,enable,disable};
}
type Proximity=ReturnType<typeof useAddressProximity>;
export function AddressProximityControl({proximity,disabled=false}:{proximity:Proximity;disabled?:boolean}){
 return <div className="grid gap-1 rounded-xl border border-line bg-sunken px-3 py-2">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <button type="button" disabled={disabled} onClick={proximity.origin||proximity.busy?proximity.disable:proximity.enable}
    aria-pressed={!!proximity.origin} className="min-h-11 text-sm font-bold text-brand hover:underline disabled:opacity-60">
    {proximity.busy?"Annuler la localisation":proximity.origin?"Désactiver la proximité":"Privilégier les adresses proches de moi"}
   </button>
   {proximity.busy&&<span role="status" className="text-xs text-muted">Localisation…</span>}
   {proximity.status&&<span role="status" className="text-xs text-muted">{proximity.status}</span>}
  </div>
  <p className="text-xs leading-relaxed text-muted">Position approximative (arrondie à environ 100 m), envoyée au service d’adresses (Google si activé, ou IGN) pour classer les résultats. Aucune position ajoutée à la réservation : aucune adresse n’est sélectionnée automatiquement.</p>
 </div>;
}
