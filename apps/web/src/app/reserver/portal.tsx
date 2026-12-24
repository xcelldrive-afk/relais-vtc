"use client";
import {useMemo,useRef,useState} from "react";
import Link from "next/link";
import {formatEuros,toParisLocal} from "@relais/shared";
import {RouteAddressFields,swapPlaces} from "@/components/reservation-journey";
import {Stepper} from "@/components/stepper";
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
 return <main className="mx-auto grid w-full max-w-5xl min-w-0 gap-5 px-4 pb-12 pt-5 sm:px-6 sm:pt-8">
  <header className="relais-reveal relative isolate grid overflow-hidden gap-5 rounded-[1.75rem] bg-deep px-5 py-6 text-surface sm:grid-cols-[1fr_auto] sm:items-end sm:p-8">\n   <svg aria-hidden="true" viewBox="0 0 360 180" className="pointer-events-none absolute -right-7 -top-8 -z-10 hidden h-full min-h-40 w-1/2 text-brand-soft opacity-35 sm:block" fill="none"><path d="M25 120h58q24 0 24-24V76q0-24 24-24h52q26 0 26 26v14q0 26 26 26h90" stroke="currentColor" strokeWidth="15" opacity=".16" strokeLinecap="round"/><path className="relais-route-draw" pathLength="1" d="M25 120h58q24 0 24-24V76q0-24 24-24h52q26 0 26 26v14q0 26 26 26h90" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/><circle cx="25" cy="120" r="8" fill="currentColor"/><circle cx="325" cy="118" r="10" stroke="currentColor" strokeWidth="4"/></svg>
   <div className="min-w-0"><p className="mb-2 text-xs font-bold uppercase tracking-widest text-brand-soft">Relais VTC · Réservation</p>
    <h1 className="font-display text-[clamp(2rem,5vw,3rem)] font-bold leading-tight">Où allez-vous ?</h1>
    <p className="mt-2 max-w-md text-sm leading-relaxed opacity-90">Préparez votre trajet, choisissez votre chauffeur et consultez le prix avant d’envoyer votre demande.</p>
   </div><Link href="/passager" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/30 px-4 text-sm font-bold text-surface">Mon espace passager →</Link>
  </header>
  <ul aria-label="Les engagements de réservation" className="grid gap-2 rounded-2xl border border-line bg-raised p-3 text-xs font-semibold text-muted sm:grid-cols-3 sm:p-4"><li className="flex items-center gap-2"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">✓</span>Prix avant envoi</li><li className="flex items-center gap-2"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">✓</span>Chauffeur vérifié</li><li className="flex items-center gap-2"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">✓</span>Suivi de la demande</li></ul>
  <ol aria-label="Étapes du portail" className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-raised p-3">
   {["Trajet","Chauffeur","Devis et envoi"].map((label,i)=>{const index=selection?2:stage==="route"?0:1;return <li key={label} aria-current={i===index?"step":undefined} className="grid gap-1.5"><span className={`h-1.5 rounded-full ${i<=index?"bg-brand":"bg-sunken"}`} aria-hidden/><span className={`text-xs ${i===index?"font-bold text-brand":"font-medium text-muted"}`}>{i+1} · {label}</span></li>;})}
  </ol>
  {account.kind==="unavailable"||choices===null?<section role="alert" className="rounded-3xl border border-line bg-raised p-5"><h2 className="text-xl font-bold">Réservation indisponible</h2><p className="mt-2 text-sm text-muted">Nous n’avons pas pu vérifier votre compte ou l’annuaire. Réessayez plus tard, sans transmettre une deuxième demande.</p><Link href="/passager" className="mt-3 inline-flex min-h-12 items-center font-semibold text-brand underline">Revenir à mon espace</Link></section>:
   account.kind==="unverified"?<section className="rounded-3xl border border-line bg-raised p-5"><h2 className="text-xl font-bold">Confirmez votre compte</h2><p className="mt-2 text-sm text-muted">Vérifiez votre adresse e-mail ou téléphone avant de réserver depuis votre compte.</p><Link href="/passager" className="mt-3 inline-flex min-h-12 items-center font-semibold text-brand underline">Vérifier mon compte</Link></section>:
   selection?<section className="mx-auto grid w-full max-w-xl min-w-0 gap-4">
     <div className="rounded-2xl border border-brand/30 bg-brand-soft p-4"><p className="text-xs font-bold uppercase tracking-wide text-brand">{selection.accountBooking?"Chauffeur référent":"Chauffeur choisi"}</p><h2 className="font-display text-xl font-bold">{selection.company}</h2><p className="mt-1 text-sm text-muted">Vérifiez les options et le prix du trajet. Aucune demande n’a encore été créée.</p></div>
     <RequestForm slug={selection.slug} seats={selection.seats} vehicle={selection.vehicle} options={selection.options} pilot accountBooking={selection.accountBooking} historyBooking={selection.historyBooking} initialContact={selection.contact} initialFrom={from} initialTo={to} initialPickupAt={pickupAt} initialPassengers={passengers} initialLuggage={luggage} onChangeDriver={selection.accountBooking?undefined:changeDriver}/>
   </section>:
   <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
    {stage==="route"?<section className="relais-reveal grid min-w-0 gap-4 rounded-3xl border border-line bg-raised p-4 sm:p-6">
     <div><h2 className="font-display text-2xl font-bold">Votre trajet</h2><p className="mt-1 text-sm text-muted">Choisissez une suggestion et indiquez votre heure de prise en charge.</p></div>
     {selectedHubSide&&<button type="button" onClick={switchHub} className="relais-action flex min-h-12 items-center justify-between gap-2 rounded-xl border border-brand bg-brand-soft px-3 text-left text-sm font-semibold text-brand">{selectedHubSide==="from"?"Je souhaite aller vers ce lieu":"Je souhaite partir de ce lieu"} <span aria-hidden>⇄</span></button>}
     <RouteAddressFields from={from} to={to} onFrom={setFrom} onTo={setTo} onSwap={reverse} revision={revision} disabled={false}/>
     <label className="grid gap-1.5"><span className="text-sm font-semibold">Date et heure de prise en charge</span><input type="datetime-local" value={pickupAt} min={minDate} onChange={e=>setPickupAt(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-base"/><span className="text-xs text-muted">Heure de Paris · au moins une heure à l’avance.</span></label>
     <div className="grid grid-cols-2 gap-3"><Stepper label="Passagers" value={passengers} min={1} max={8} onChange={setPassengers}/><Stepper label="Bagages" value={luggage} min={0} max={10} onChange={setLuggage}/></div>
     <button type="button" disabled={!ready} onClick={showChoices} className="relais-action min-h-12 rounded-xl bg-brand px-4 font-bold text-brand-ink disabled:opacity-50">Voir les chauffeurs →</button>
     {!ready&&<p className="text-xs text-muted">Renseignez les deux adresses et une date valide pour continuer.</p>}
    </section>:<section className="relais-reveal grid min-w-0 gap-4 rounded-3xl border border-line bg-raised p-4 sm:p-6">
     <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 ref={heading} tabIndex={-1} className="font-display text-2xl font-bold">{linked?"Votre chauffeur habituel":"Choisir votre chauffeur"}</h2><p className="mt-1 text-sm text-muted">Le tarif final et la possibilité de prendre en charge le trajet seront vérifiés à l’étape suivante.</p></div><button type="button" disabled={busy} onClick={()=>setStage("route")} className="min-h-11 text-sm font-semibold text-brand underline disabled:opacity-40">Modifier le trajet</button></div>
     {!linked&&<div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm font-semibold">Ville du chauffeur<input maxLength={70} value={city} onChange={e=>{setCity(e.target.value);setLimit(12);}} placeholder="Toutes les villes" className="min-h-12 w-full rounded-xl border border-line bg-surface px-3"/></label><label className="grid gap-1 text-sm font-semibold">Catégorie<select value={category} onChange={e=>{setCategory(e.target.value);setLimit(12);}} className="min-h-12 w-full rounded-xl border border-line bg-surface px-3"><option value="">Tous les véhicules</option>{categories.map(c=><option key={c} value={c}>{labels[c]??c}</option>)}</select></label></div>}
     <p aria-live="polite" className="text-sm font-semibold text-muted">{filtered.length} chauffeur{filtered.length!==1?"s":""} correspondant{filtered.length!==1?"s":""} aux critères</p>
     {linked&&<p className="rounded-xl bg-brand-soft p-3 text-sm text-brand">Vous pouvez demander votre chauffeur référent ou son réseau à l’étape suivante. Votre rattachement reste inchangé.</p>}
     {error&&<p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm font-semibold">{error}</p>}
     {filtered.length===0?<div className="rounded-2xl bg-surface p-4"><p className="font-bold">{linked?"Votre chauffeur n’est pas réservable pour cette capacité.":"Aucun chauffeur ne correspond à ces critères."}</p><p className="mt-1 text-sm text-muted">{linked?"Contactez votre référent ou modifiez le nombre de passagers.":"Élargissez la ville ou la catégorie, ou ajustez le nombre de passagers."}</p></div>:
     <ul className="grid gap-2">{filtered.slice(0,limit).map(d=><li key={d.slug} className="grid min-w-0 gap-3 rounded-2xl border border-line bg-surface p-4">
       <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><p className="text-xs text-muted">{d.city??"Ville à confirmer"}</p><strong className="block break-words font-display text-lg">{d.company}</strong><p className="text-sm text-muted">{[d.vehicle, d.category?labels[d.category]??d.category:null].filter(Boolean).join(" · ")||"Véhicule à confirmer"}</p></div><div className="text-right"><p className="text-xs text-muted">Minimum de course</p><p className="font-bold tabular-nums">{Number.isFinite(d.minimumCents)&&d.minimumCents>=0?formatEuros(d.minimumCents):"À confirmer"}</p></div></div>
       <span className="w-fit rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">{d.seats===null?"Capacité à confirmer":`${d.seats} passagers maximum`}</span>
       <button type="button" disabled={busy} onClick={()=>void choose(d)} className="relais-action min-h-12 rounded-xl bg-brand px-4 font-bold text-brand-ink disabled:opacity-50">{busy?"Vérification…":"Choisir et calculer mon prix"}</button>
      </li>)}</ul>}
      {filtered.length>limit&&<button type="button" disabled={busy} onClick={()=>setLimit(n=>n+12)} className="min-h-12 rounded-xl border border-brand px-4 font-semibold text-brand">Afficher d’autres chauffeurs</button>}
    </section>}
    <aside className="grid min-w-0 gap-3">
      <section className="rounded-3xl border border-line bg-raised p-5"><h2 className="font-display text-xl font-bold">Votre réservation</h2>
       <div className="mt-4 grid gap-3 text-sm"><div><span className="text-xs font-semibold uppercase tracking-wide text-muted">Départ</span><p className="break-words font-semibold">{from?.label??"À renseigner"}</p></div><div><span className="text-xs font-semibold uppercase tracking-wide text-muted">Arrivée</span><p className="break-words font-semibold">{to?.label??"À renseigner"}</p></div><div className="border-t border-line pt-3"><span className="text-xs font-semibold uppercase tracking-wide text-muted">Prise en charge</span><p className="font-semibold">{pickupAt?pickupAt.replace("T"," à "):"À définir"} · {passengers} passager{passengers>1?"s":""}</p></div></div>
       <p className="mt-4 rounded-xl bg-surface p-3 text-xs leading-relaxed text-muted">Prix calculé et chauffeur à confirmer. Aucun paiement ni trajet réel pendant le pilote.</p>
      </section>
      {!linked&&<section className="rounded-3xl border border-line bg-raised p-5"><h2 className="font-display text-lg font-bold">Votre compte passager</h2><p className="mt-2 text-sm text-muted">{account.kind==="account"?"Les nouvelles demandes depuis votre compte restent dans votre historique privé. Vous pouvez aussi rattacher un chauffeur grâce à son invitation.":account.kind==="unlinked"?"Pour rattacher vos demandes à votre historique et conserver votre chauffeur référent, utilisez son invitation. Les demandes hors rattachement restent des demandes invitées.":"Vous pouvez transmettre une demande invitée. Pour un historique rattaché à votre chauffeur, connectez-vous et utilisez son invitation."}</p><Link href="/passager" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-4 font-semibold text-brand">Accéder à mon compte</Link></section>}
    </aside>
   </div>}
 </main>;
}
