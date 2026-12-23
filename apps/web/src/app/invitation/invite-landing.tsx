"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {parseClientInvitationFragment,type ClientInvitation} from "@/lib/client-invitation";
import {beginClientInvitationAction} from "./actions";
export function InviteLanding(){
 const invitation=useRef<ClientInvitation|null>(null);
 const started=useRef(false);
 const [error,setError]=useState<string|null>(null);
 const [busy,setBusy]=useState(true);
 const [canRetry,setCanRetry]=useState(false);
 const proceed=useCallback(async(value:ClientInvitation)=>{
  setBusy(true);setError(null);
  try{const result=await beginClientInvitationAction(value);if("destination" in result){window.location.replace(result.destination);return;}setError(result.error);}
  catch{setError("La connexion a été interrompue. Réessayez pour conserver votre invitation.");}
  setBusy(false);
 },[]);
 useEffect(()=>{
  if(started.current)return;started.current=true;
  const value=parseClientInvitationFragment(window.location.hash);
  if(!value){setBusy(false);setError("Lien incomplet ou invalide. Demandez un nouveau lien à votre chauffeur.");return;}
  invitation.current=value;setCanRetry(true);
  // Aucun jeton dans le chemin de la page d’inscription ou l’historique de navigation.
  window.history.replaceState(window.history.state,"",window.location.pathname);
  void proceed(value);
 },[proceed]);
 return <div className="grid gap-4 rounded-3xl border border-hairline bg-raised p-5">
  <div className="flex items-center gap-3"><span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-xl font-bold text-brand">R</span><div><h2 className="font-display text-xl font-bold">Votre espace personnel</h2><p className="text-sm text-muted">Un compte, votre chauffeur et vos réservations.</p></div></div>
  {busy?<p role="status" className="rounded-xl bg-brand-soft p-3 text-sm">Ouverture de votre inscription sécurisée…</p>:error?<p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm">{error}</p>:null}
  {!busy&&canRetry&&<button type="button" className="min-h-12 rounded-xl bg-brand px-4 font-bold text-brand-ink" onClick={()=>{if(invitation.current)void proceed(invitation.current);}}>Réessayer</button>}
  <noscript>Activez JavaScript pour ouvrir cette invitation ou demandez le code de secours à votre chauffeur.</noscript>
 </div>;
}
