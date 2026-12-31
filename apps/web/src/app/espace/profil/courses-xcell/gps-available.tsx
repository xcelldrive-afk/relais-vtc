"use client";
import {useEffect,useRef,useState} from "react";
import {nativeAvailabilityReady,onNativeAvailability,toNative} from "@/lib/native-app";
type State="off"|"starting"|"on"|"denied"|"error"|"stop-error";
const messages:Record<State,string>={
  off:"Ta position n’est pas partagée pour les propositions.",
  starting:"Recherche d’une position GPS récente…",
  on:"Position actualisée. Garde cet écran ouvert pour recevoir les propositions de proximité.",
  denied:"Autorisation GPS refusée. Aucun classement GPS n’est possible.",
  error:"Position indisponible ou trop imprécise. Tu ne seras pas classé sur une position ancienne.",
  "stop-error":"Envoi arrêté sur ton appareil. La révocation n'a pas été confirmée ; réessaie dès que le réseau revient."
};
const request=(body:object,keepalive=false)=>fetch("/api/dispatch/gps",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body),cache:"no-store",keepalive});
export function GpsAvailable({allowed}:{allowed:boolean}){
  const [state,setState]=useState<State>("off"),[wanted,setWanted]=useState(false),[busy,setBusy]=useState(false);
  const [native,setNative]=useState(false);const nativeRef=useRef(false);
  const session=useRef<string|null>(null),generation=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null),mounted=useRef(true);
  const cancelTimer=()=>{if(timer.current){clearTimeout(timer.current);timer.current=null;}};
  async function stop(next:State="off"){
    ++generation.current;cancelTimer();const old=session.current;setWanted(false);setBusy(true);
    if(nativeRef.current){toNative({type:"availability-stop"});if(old)void request({action:"stop",session:old},true).catch(()=>{});session.current=null;setBusy(false);return;}
    let ok=true;try{if(old){const r=await request({action:"stop",session:old},true);ok=r.ok||r.status===401;}}catch{ok=false;}
    if(ok&&session.current===old)session.current=null;
    if(mounted.current){setState(ok?next:"stop-error");setBusy(false);}
  }
  useEffect(()=>{
    mounted.current=true;
    if(nativeAvailabilityReady()){nativeRef.current=true;setNative(true);const off=onNativeAvailability(s=>{setState(s.state);setWanted(s.state==="on"||s.state==="starting"||s.state==="error");setBusy(false);});toNative({type:"availability-status"});return()=>{mounted.current=false;off();};}
    const hide=()=>{if(document.visibilityState==="hidden"&&session.current)void stop();};
    const unload=()=>{++generation.current;cancelTimer();const id=session.current;session.current=null;if(id)void request({action:"stop",session:id},true).catch(()=>{});};
    document.addEventListener("visibilitychange",hide);window.addEventListener("pagehide",unload);
    return()=>{mounted.current=false;unload();document.removeEventListener("visibilitychange",hide);window.removeEventListener("pagehide",unload);};
    // La session est propre à cet écran et ne reprend jamais automatiquement.
  },[]);
  const start=async()=>{
    if(!allowed)return;
    if(!nativeRef.current&&!("geolocation" in navigator)){setState("denied");return;}
    const v=++generation.current;setBusy(true);setState("starting");
    try{
      const response=await request({action:"begin",native:nativeRef.current});const data=await response.json() as {session?:string;token?:string};
      if(!response.ok||!data.session)throw Error("begin");
      const id=data.session;
      if(v!==generation.current||!mounted.current||document.visibilityState==="hidden"){void request({action:"stop",session:id},true).catch(()=>{});if(mounted.current&&v===generation.current)setState("off");return;}
      session.current=id;setWanted(true);
      if(nativeRef.current){if(!data.token){void request({action:"stop",session:id},true).catch(()=>{});throw Error("token");}toNative({type:"availability-start",token:data.token});return;}
      const active=()=>mounted.current&&generation.current===v&&session.current===id;
      const next=()=>{if(active())timer.current=setTimeout(tick,15_000);};
      const tick=()=>{
        if(!active())return;
        if(document.visibilityState==="hidden"){void stop();return;}
        navigator.geolocation.getCurrentPosition(async p=>{
          if(!active())return;
          if(!Number.isFinite(p.coords.accuracy)||p.coords.accuracy>150||Date.now()-p.timestamp>60_000){setState("error");next();return;}
          try{
            const r=await request({action:"fix",session:id,fix:{lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,recordedAt:p.timestamp}});
            if(!active())return;
            if(r.status===401||r.status===409){void stop("off");return;}
            setState(r.ok?"on":"error");
          }catch{if(active())setState("error");}
          next();
        },e=>{if(!active())return;if(e.code===e.PERMISSION_DENIED){void stop("denied");return;}setState("error");next();},{enableHighAccuracy:true,maximumAge:0,timeout:10_000});
      };
      tick();
    }catch{if(mounted.current&&generation.current===v)setState("error");}
    finally{if(mounted.current&&generation.current===v)setBusy(false);}
  };
  return <section aria-labelledby="gps-dispo" className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
    <h2 id="gps-dispo" className="text-lg font-bold">Disponibilité GPS · TEST</h2>
    <p className="text-sm text-muted">Partage volontaire pour classer les propositions fictives de proximité. Aucun passager réel. Seul le répartiteur utilise ta dernière position ; aucun historique de coordonnées ni accès passager. Le rang et le résultat des exercices sont conservés au plus 7 jours avant nettoyage quotidien. {native?"Service GPS visible, même écran verrouillé ; arrêt manuel ou après 8 h.":"Arrêt automatique en quittant cet écran, session de 8 h maximum."} Le partage s’arrête à la fin de la campagne ; une position de plus d’une minute est exclue.</p>
    <button type="button" role="switch" aria-checked={wanted} disabled={busy||(!allowed&&!wanted&&state!=="stop-error")} onClick={()=>{if(wanted||state==="stop-error")void stop();else void start();}} className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-line px-3 text-left font-semibold disabled:opacity-60">
      {state==="stop-error"?"Réessayer l’arrêt":wanted?"Disponible (arrêter)":"Me rendre disponible par GPS"}
      <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${wanted?"justify-end bg-brand":"justify-start bg-line"}`}><span className="size-5 rounded-full bg-raised"/></span>
    </button>
    {!allowed&&<p className="text-sm text-muted">Le mode GPS s’ouvre uniquement pendant la campagne de test autorisée.</p>}
    <p role="status" aria-live="polite" className="text-sm text-muted">{native&&state==="on"?"Position confirmée. GPS actif, même écran verrouillé.":messages[state]}</p>
    {!native&&<p className="text-xs text-muted">Sur cette version, la disponibilité fonctionne écran ouvert. Le GPS en arrière-plan nécessite l’application chauffeur mise à jour.</p>}
  </section>;
}
