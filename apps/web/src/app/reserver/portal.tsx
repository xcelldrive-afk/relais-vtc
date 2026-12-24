"use client";
import {useMemo,useRef,useState} from "react";
import Link from "next/link";
import {formatEuros,toParisLocal} from "@relais/shared";
import {RouteAddressFields,swapPlaces} from "@/components/reservation-journey";
import {btn,group,RouteLine} from "@/components/ui";
import {Stepper} from "@/components/stepper";
import {localDateLabel} from "@/lib/local-date-label";
import type {Place} from "@/components/address-field";
import {filterBookingDrivers,type BookingAccountState,type BookingDriverCard} from "@/lib/booking-portal";
import {RequestForm,type RetainedBookingJourney} from "@/app/[slug]/request-form";
import {selectBookingDriver,type BookingSelection} from "./actions";

const labels:Record<string,string>={berline:"Berline",van:"Van",premium:"Premium",electrique:"Électrique"};
export function ReservationPortal({account,choices,initialFrom,initialTo}:{account:BookingAccountState;choices:BookingDriverCard[]|null;initialFrom:Place|null;initialTo:Place|null}){
 const [from,setFrom]=useState(initialFrom),[to,setTo]=useState(initialTo);
 const [revision,setRevision]=useState(0),[pickupAt,setPickupAt]=useState("");
 const [passengers,setPassengers]=useState(1),[luggage,setLuggage]=useState(1);
 const [city,setCity]=useState(""),[category,setCategory]=useState("");
 const [stage,setStage]=useState<"route"|"choices">("route"),[limit,setLimit]=useState(12);
 const [selection,setSelection]=useState<BookingSelection|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const picking=useRef(false), heading=useRef<HTMLHeadingElement>(null);
 const minDate=useMemo(()=>toParisLocal(new Date(Date.now()+65*60_000)),[]);
 const ready=!!from&&!!to&&pickupAt.length===16&&pickupAt>=minDate;
 const filtered=useMemo(()=>filterBookingDrivers(choices??[],{city,category,passengers}),[choices,city,category,passengers]);
 const categories=useMemo(()=>Array.from(new Set((choices??[]).flatMap(d=>d.category?[d.category]:[]))).sort(),[choices]);
 const linked=account.kind==="linked";
 function reverse(){const s=swapPlaces(from,to);if(!s)return;setFrom(s.from);setTo(s.to);setRevision(n=>n+1);}
 async function choose(d:BookingDriverCard){
  if(picking.current||!ready||selection)return;
  picking.current=true;setBusy(true);setError("");
  try{
   const result=await selectBookingDriver(d.slug,passengers);
   if("error" in result){setError(result.error);return;}
   setSelection(result.selection);
  }catch{setError("La sélection n’a pas pu être vérifiée. Aucune demande n’a été créée.");}
  finally{picking.current=false;setBusy(false);}
 }
 function showChoices(){if(!ready)return;setStage("choices");setError("");setLimit(12);requestAnimationFrame(()=>heading.current?.focus());}
 function changeDriver(journey:RetainedBookingJourney){
  setSelection(null);setError("");setFrom(journey.from);setTo(journey.to);setPickupAt(journey.pickupAt);setPassengers(journey.passengers);setLuggage(journey.luggage);setRevision(n=>n+1);
  setStage(journey.from&&journey.to&&journey.pickupAt>=minDate?"choices":"route");
 }
 const singleHub=(initialFrom??initialTo);
 const selectedHubSide=singleHub&&!!from&&from.label===singleHub.label&&!to?"from":singleHub&&!!to&&to.label===singleHub.label&&!from?"to":null;
 function switchHub(){if(selectedHubSide==="from"){setFrom(null);setTo(singleHub);}else if(selectedHubSide==="to"){setTo(null);setFrom(singleHub);}else return;setRevision(n=>n+1);}
 const index=selection?2:stage==="route"?0:1;
 return <main className="mx-auto grid w-full max-w-5xl min-w-0 grid-cols-1 gap-8 px-5 pb-12 pt-4 sm:pt-8">
  <header className="grid gap-6"><div><h1 className="text-[clamp(2.25rem,6vw,3.5rem)] leading-[1.05]">{selection?"Votre demande":"Où allez-vous ?"}</h1>
    <p className="mt-2 text-muted">Le prix s’affiche avant l’envoi de votre demande.</p></div>
  <ol aria-label="Étapes de la réservation" className="grid max-w-xl grid-cols-3 gap-2">
   {["Trajet","Chauffeur","Prix et envoi"].map((label,i)=><li key={label} aria-current={i===index?"step":undefined} className="grid gap-2"><span className={`h-1 rounded-full ${i<=index?"bg-brand":"bg-line"}`} aria-hidden="true"/><span className={`text-sm ${i===index?"font-medium text-ink":"text-muted"}`}>{label}</span></li>)}
  </ol></header>
  {account.kind==="unavailable"||choices===null?<section role="alert" className="rounded-3xl border border-line bg-raised p-5"><h2 className="text-xl font-bold">Réservation indisponible</h2><p className="mt-2 text-sm text-muted">Nous n’avons pas pu vérifier votre compte ou l’annuaire. Réessayez plus tard, sans transmettre une deuxième demande.</p><Link href="/passager" className="mt-3 inline-flex min-h-12 items-center font-semibold text-brand underline">Revenir à mon espace</Link></section>:
   account.kind==="unverified"?<section className="rounded-3xl border border-line bg-raised p-5"><h2 className="text-xl font-bold">Confirmez votre compte</h2><p className="mt-2 text-sm text-muted">Vérifiez votre adresse e-mail ou téléphone avant de réserver depuis votre compte.</p><Link href="/passager" className="mt-3 inline-flex min-h-12 items-center font-semibold text-brand underline">Vérifier mon compte</Link></section>:
   selection?<section className="mx-auto grid w-full max-w-xl min-w-0 gap-4">
     <div className="border-b border-line pb-4"><p className="text-sm text-muted">{selection.accountBooking?"Chauffeur référent":"Chauffeur choisi"}</p><h2 className="text-2xl">{selection.company}</h2><p className="mt-1 text-sm text-muted">Aucune demande n’a encore été créée.</p></div>
     <RequestForm embedded slug={selection.slug} seats={selection.seats} vehicle={selection.vehicle} options={selection.options} pilot accountBooking={selection.accountBooking} historyBooking={selection.historyBooking} initialContact={selection.contact} initialFrom={from} initialTo={to} initialPickupAt={pickupAt} initialPassengers={passengers} initialLuggage={luggage} onChangeDriver={selection.accountBooking?undefined:changeDriver}/>
   </section>:
   <div className="grid min-w-0 grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
    {stage==="route"?<section aria-label="Votre trajet" className="grid min-w-0 grid-cols-1 gap-6">
     {selectedHubSide&&<button type="button" onClick={switchHub} className={btn.secondary}>{selectedHubSide==="from"?"Je souhaite aller vers ce lieu":"Je souhaite partir de ce lieu"}</button>}
     <RouteAddressFields from={from} to={to} onFrom={setFrom} onTo={setTo} onSwap={reverse} revision={revision} disabled={false}/>
     <label className="grid gap-1.5"><span className="text-sm font-medium text-muted">Date et heure de prise en charge</span><input type="datetime-local" value={pickupAt} min={minDate} onChange={e=>setPickupAt(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base"/><span className="text-xs text-muted">Heure de Paris, au moins une heure à l’avance.</span></label>
     <div className="grid grid-cols-2 gap-3"><Stepper label="Passagers" value={passengers} min={1} max={8} onChange={setPassengers}/><Stepper label="Bagages" value={luggage} min={0} max={10} onChange={setLuggage}/></div>
     <button type="button" disabled={!ready} onClick={showChoices} className={btn.primary+" min-h-14 text-lg"}>Voir les chauffeurs</button>
     {!ready&&<p className="-mt-3 text-sm text-muted">Renseignez les deux adresses et une date valide pour continuer.</p>}
    </section>:<section className="grid min-w-0 grid-cols-1 gap-5">
     <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 ref={heading} tabIndex={-1} className="text-2xl">{linked?"Votre chauffeur habituel":"Choisir votre chauffeur"}</h2><p className="mt-1 text-sm text-muted">Le tarif final et la possibilité de prendre en charge le trajet seront vérifiés à l’étape suivante.</p></div><button type="button" disabled={busy} onClick={()=>setStage("route")} className={btn.quiet}>Modifier le trajet</button></div>
     {!linked&&<div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm font-semibold">Ville du chauffeur<input maxLength={70} value={city} onChange={e=>{setCity(e.target.value);setLimit(12);}} placeholder="Toutes les villes" className="min-h-12 w-full rounded-xl border border-line bg-raised px-3"/></label><label className="grid gap-1 text-sm font-semibold">Catégorie<select value={category} onChange={e=>{setCategory(e.target.value);setLimit(12);}} className="min-h-12 w-full rounded-xl border border-line bg-raised px-3"><option value="">Tous les véhicules</option>{categories.map(c=><option key={c} value={c}>{labels[c]??c}</option>)}</select></label></div>}
     <p aria-live="polite" className="text-sm font-semibold text-muted">{filtered.length} chauffeur{filtered.length!==1?"s":""} correspondant{filtered.length!==1?"s":""} aux critères</p>
     {linked&&<p className="rounded-xl bg-brand-soft p-3 text-sm text-brand">Vous pouvez demander votre chauffeur référent ou son réseau à l’étape suivante. Votre rattachement reste inchangé.</p>}
     {error&&<p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm font-semibold">{error}</p>}
     {filtered.length===0?<div className="rounded-2xl bg-surface p-4"><p className="font-bold">{linked?"Votre chauffeur n’est pas réservable pour cette capacité.":"Aucun chauffeur ne correspond à ces critères."}</p><p className="mt-1 text-sm text-muted">{linked?"Contactez votre référent ou modifiez le nombre de passagers.":"Élargissez la ville ou la catégorie, ou ajustez le nombre de passagers."}</p></div>:
     <ul className={group}>{filtered.slice(0,limit).map(d=><li key={d.slug} className="grid min-w-0 gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
       <div className="min-w-0"><strong className="block break-words font-display text-xl font-medium">{d.company}</strong><p className="mt-0.5 text-muted">{[d.vehicle, d.category?labels[d.category]??d.category:null].filter(Boolean).join(", ")||"Véhicule à confirmer"}</p><p className="text-sm text-muted">{d.city??"Ville à confirmer"}, {d.seats===null?"capacité à confirmer":`${d.seats} passagers maximum`}</p></div>
       <div className="flex items-center justify-between gap-5 sm:justify-end"><p className="sm:text-right"><span className="block text-xs text-muted">Minimum de course</span><span className="font-display text-lg font-medium tabular-nums">{Number.isFinite(d.minimumCents)&&d.minimumCents>=0?formatEuros(d.minimumCents):"À confirmer"}</span></p>
       <button type="button" disabled={busy} aria-label={`Choisir ${d.company} et calculer mon prix`} onClick={()=>void choose(d)} className={btn.primary}>{busy?"Vérification…":"Choisir"}</button></div>
      </li>)}</ul>}
      {filtered.length>limit&&<button type="button" disabled={busy} onClick={()=>setLimit(n=>n+12)} className={btn.secondary}>Afficher d’autres chauffeurs</button>}
    </section>}
    <aside className="grid min-w-0 grid-cols-1 gap-8 lg:sticky lg:top-6">
      <section aria-labelledby="recap" className={`rounded-2xl border border-line bg-raised p-5 sm:p-6 ${from||to?"":"max-lg:hidden"}`}><h2 id="recap" className="mb-5 text-lg">Votre réservation</h2>
       <RouteLine from={from?.label??"Départ à renseigner"} to={to?.label??"Arrivée à renseigner"}/>
       <p className="mt-5 border-t border-hairline pt-4 text-sm text-muted">{pickupAt?localDateLabel(pickupAt):"Date à définir"}, {passengers} passager{passengers>1?"s":""}, {luggage} bagage{luggage>1?"s":""}</p>
      </section>
      {!linked&&<section aria-labelledby="compte"><h2 id="compte" className="text-lg">Votre compte passager</h2><p className="mt-1.5 text-sm text-muted">{account.kind==="account"?"Les demandes faites depuis votre compte restent dans votre historique privé. Vous pouvez aussi rattacher un chauffeur grâce à son invitation.":account.kind==="unlinked"?"Utilisez l’invitation de votre chauffeur pour garder l’historique de vos demandes. Sans rattachement, votre demande est envoyée en tant qu’invité.":"Vous pouvez réserver sans compte. Pour garder un historique, connectez-vous avec l’invitation de votre chauffeur."}</p><Link href="/passager" className={btn.quiet}>Accéder à mon compte</Link></section>}
      <p className="text-sm text-muted">Prix calculé et chauffeur à confirmer. Aucun paiement ni trajet réel pendant le pilote.</p>
    </aside>
   </div>}
 </main>;
}
