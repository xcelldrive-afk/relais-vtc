"use client";
import {useEffect,useMemo,useRef,useState,useTransition} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {formatEuros,toParisLocal} from "@relais/shared";
import {RouteAddressFields,swapPlaces} from "@/components/reservation-journey";
import {btn,group,RouteLine} from "@/components/ui";
import {SpaceSwitch} from "@/components/space-switch";
import {ReturnField,returnReady} from "@/components/return-field";
import {Stepper} from "@/components/stepper";
import {localDateLabel} from "@/lib/local-date-label";
import {bookingLocalToUtc,bookingTimeReady} from "@/lib/booking-local-time";
import type {Place} from "@/components/address-field";
import {bookingPortalAccess,canRequestBookingOffers,COMPARISON_PAGE_SIZE,filterBookingDrivers,nextComparisonBatch,nextComparisonPage,retryComparisonPages,sortByPrice,summarizeComparisonPages,type BookingAccountState,type BookingDriverCard,type ComparisonPage} from "@/lib/booking-portal";
import {RequestForm,type RetainedBookingJourney} from "@/app/[slug]/request-form";
import {clearBookingDraft,peekBookingDraft} from "@/lib/booking-draft";
import {VoiceTrip,type VoiceRide} from "./voice-trip";
import {compareDrivers,selectBookingDriver,type BookingSelection} from "./actions";
import {orderOfferAction} from "./order-actions";
import {OrderForm} from "./order-form";
import type {OrderOffer} from "@/lib/orders/orders";
import type {SavedPlace} from "@/lib/saved-places";

const labels:Record<string,string>={berline:"Berline",van:"Van",premium:"Premium",electrique:"Électrique"};
/** Le prix du trajet quand il est connu ; sinon le minimum de course, nommé comme tel. */
function PriceCell({price,comparing,estimated,minimumCents,both=false}:{both?:boolean;price?:{cents:number;instant?:boolean}|{unavailable:true};comparing:boolean;estimated:boolean;minimumCents:number}){
 const known=price&&"cents" in price,away=price&&"unavailable" in price;
 const label=away?"À cette heure":known?(estimated?"Prix estimé":both?"Prix aller-retour":"Prix du trajet"):"Minimum de course";
 return <p className="min-w-0 sm:text-right" aria-busy={comparing}><span className="block text-xs text-muted">{label}</span><span className={`font-display text-lg font-medium tabular-nums ${comparing?"opacity-50":""}`}>{away?"Indisponible":known?formatEuros(price.cents):Number.isFinite(minimumCents)&&minimumCents>=0?formatEuros(minimumCents):"À confirmer"}</span>{known&&!comparing&&<span className="block text-sm text-muted">{price.instant?"Confirmation immédiate":"Réponse du chauffeur"}</span>}{!known&&!away&&!comparing&&<span className="block text-xs text-muted">Tarif à calculer après sélection</span>}</p>;
}
export function ReservationPortal({account,choices,initialFrom,initialTo,initialCity="",pilot=true,saved=null}:{saved?:SavedPlace[]|null;account:BookingAccountState;choices:BookingDriverCard[]|null;initialFrom:Place|null;initialTo:Place|null;initialCity?:string;pilot?:boolean}){
 // Trajet commencé sur une page publique : il arrive déjà rempli. Repris une seule fois.
 const [draft]=useState(peekBookingDraft);
 const access=bookingPortalAccess(account,choices);
 const router=useRouter(),[refreshing,startRefresh]=useTransition();
 useEffect(()=>{if(access==="ready")clearBookingDraft();},[access]);
 const [from,setFrom]=useState(draft?.from??initialFrom),[to,setTo]=useState(draft?.to??initialTo);
 const [talking,setTalking]=useState(false);
 const [revision,setRevision]=useState(0),[pickupAt,setPickupAt]=useState(draft?.pickupAt??"");
 const [returnAt,setReturnAt]=useState<string|null>(null),[askReturn,setAskReturn]=useState(false);
 const [passengers,setPassengers]=useState(1),[luggage,setLuggage]=useState(1);
 const [city,setCity]=useState(initialCity),[category,setCategory]=useState("");
 const linked=account.kind==="linked";
 const [stage,setStage]=useState<"route"|"choices">(()=>draft?.from&&draft.to&&bookingTimeReady(draft.pickupAt,toParisLocal(new Date(Date.now()+65*60_000)))?"choices":"route"),[limit,setLimit]=useState(COMPARISON_PAGE_SIZE);
 const [selection,setSelection]=useState<BookingSelection|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const picking=useRef(false), heading=useRef<HTMLHeadingElement>(null), routeHeading=useRef<HTMLHeadingElement>(null), comparisonStatus=useRef<HTMLParagraphElement>(null);
 const minDate=useMemo(()=>toParisLocal(new Date(Date.now()+65*60_000)),[]);
 const validPickup=bookingTimeReady(pickupAt,minDate),invalidPickup=!!pickupAt&&!bookingLocalToUtc(pickupAt);
 const ready=!!from&&!!to&&validPickup&&returnReady(returnAt,pickupAt);
 const offersAllowed=canRequestBookingOffers(account,choices,ready);
 const filtered=useMemo(()=>filterBookingDrivers(choices??[],{city,category,passengers}),[choices,city,category,passengers]);
 // Chaque lot de douze n'est calculé que lorsqu'il devient visible. Le trajet et les filtres invalident les anciennes réponses.
 const [compared,setCompared]=useState<{key:string;pages:(ComparisonPage|undefined)[]}|null>(null);
 const slugs=useMemo(()=>filtered.map(d=>d.slug),[filtered]);
 const visible=useMemo(()=>filtered.slice(0,limit),[filtered,limit]);
 const compareKey=stage==="choices"&&offersAllowed&&!selection&&from&&to&&slugs.length?JSON.stringify([slugs,from.lon,from.lat,to.lon,to.lat,pickupAt,returnAt,passengers,luggage]):"";
 const fresh=compared&&compared.key===compareKey?compared:null;
 const pendingIndex=nextComparisonPage(slugs,limit,fresh?.pages??[]);
 const pending=pendingIndex===null?[]:nextComparisonBatch(slugs,limit,pendingIndex),batchKey=JSON.stringify(pending);
 const comparing=!!compareKey&&pending.length>0;
 useEffect(()=>{
  if(!compareKey||pendingIndex===null||!pending.length||!from||!to)return;
  let current=true;
  const finish=(page:ComparisonPage)=>{
   if(!current)return;
   setCompared(previous=>{
    const pages=previous?.key===compareKey?previous.pages:[];
    if(pages[pendingIndex])return previous;
    const next=[...pages];next[pendingIndex]=page;
    return {key:compareKey,pages:next};
   });
  };
  const timer=setTimeout(()=>{
   void compareDrivers(pending,{pickup:{label:from.label,lon:from.lon,lat:from.lat},dropoff:{label:to.label,lon:to.lon,lat:to.lat},pickupAt,...(returnAt?{returnAt}:{}),passengers,luggage})
    .then(r=>finish("error" in r?{prices:{},estimated:false,error:r.error}:{prices:r.comparison.prices,estimated:r.comparison.routeSource==="estimation",error:""}))
    .catch(()=>finish({prices:{},estimated:false,error:"Les prix n’ont pas pu être calculés pour certains chauffeurs. Choisissez un chauffeur pour voir le sien."}));
  },300);
  return()=>{current=false;clearTimeout(timer);};
 // eslint-disable-next-line react-hooks/exhaustive-deps -- compareKey et batchKey résument le trajet et le prochain lot
 },[compareKey,batchKey,pendingIndex]);
 const {prices,estimatedSlugs,errors}=useMemo(()=>summarizeComparisonPages(fresh?.pages??[]),[fresh]);
 function retryComparison(){
  if(!compareKey||comparing)return;
  comparisonStatus.current?.focus();
  setCompared(previous=>previous?.key===compareKey?{key:compareKey,pages:retryComparisonPages(previous.pages)}:previous);
 }
 const ordered=useMemo(()=>sortByPrice(visible,prices),[visible,prices]);
 const pricedCount=visible.filter(d=>prices[d.slug]&&"cents" in prices[d.slug]!).length;
 // Course confirmée tout de suite par Relais VTC, au tarif de la zone : une seule demande par trajet.
 const rideNow=useMemo(()=>from&&to?{pickup:{label:from.label,lon:from.lon,lat:from.lat},dropoff:{label:to.label,lon:to.lon,lat:to.lat},pickupAt,...(returnAt?{returnAt}:{}),passengers,luggage}:null,[from,to,pickupAt,returnAt,passengers,luggage]);
 const [direct,setDirect]=useState<{key:string;offer:OrderOffer}|null>(null),[ordering,setOrdering]=useState(false);
 const directKey=stage==="choices"&&offersAllowed&&!selection&&rideNow?JSON.stringify(rideNow):"";
 useEffect(()=>{
  if(!directKey)return;
  let current=true;
  void orderOfferAction(JSON.parse(directKey)).catch(():OrderOffer=>({ok:false,reason:"closed"})).then(offer=>{if(current)setDirect({key:directKey,offer});});
  return()=>{current=false;};
 },[directKey]);
 const offer=direct&&direct.key===directKey?direct.offer:null,directQuote=offer?.ok?offer.quote:null;
 function retryAccess(){
  if(refreshing)return;
  setCompared(null);setDirect(null);setSelection(null);setOrdering(false);setError("");
  // Refresh only server data; the current client-side journey stays in memory.
  startRefresh(()=>router.refresh());
 }
 const categories=useMemo(()=>Array.from(new Set((choices??[]).flatMap(d=>d.category?[d.category]:[]))).sort(),[choices]);
 /** Trajet dit ou écrit : le client a choisi chaque adresse et validé le récapitulatif à l’écran. */
 function applyVoice(r:VoiceRide){
  setFrom(r.from);setTo(r.to);setPickupAt(r.pickupAt);setPassengers(r.passengers);
  if(r.luggage!==null)setLuggage(Math.min(r.luggage,10));
  setTalking(false);setRevision(n=>n+1);setError("");setLimit(COMPARISON_PAGE_SIZE);setCompared(null);
  // Aller-retour dit à la voix : il manque l’heure du retour, demandée tout de suite dans le formulaire.
  setReturnAt(r.back?"":null);setAskReturn(r.back);
  if(r.back)return;
  if(bookingTimeReady(r.pickupAt,minDate)){setStage("choices");requestAnimationFrame(()=>heading.current?.focus());}
 }
 function reverse(){const s=swapPlaces(from,to);if(!s)return;setFrom(s.from);setTo(s.to);setRevision(n=>n+1);}
 async function choose(d:BookingDriverCard){
  if(picking.current||!ready||selection)return;
  picking.current=true;setBusy(true);setError("");
  try{
   const result=await selectBookingDriver(d.slug,passengers);
   if("error" in result){setError(result.error);return;}
   setSelection(result.selection);
  }catch{setError("Ce chauffeur n’a pas pu être vérifié. Rien n’a été envoyé : réessayez.");}
  finally{picking.current=false;setBusy(false);}
 }
 function showChoices(){if(!ready)return;setStage("choices");setError("");setLimit(COMPARISON_PAGE_SIZE);setCompared(null);requestAnimationFrame(()=>heading.current?.focus());}
 function changeDriver(journey:RetainedBookingJourney){
  setSelection(null);setError("");setCompared(null);setLimit(COMPARISON_PAGE_SIZE);setFrom(journey.from);setTo(journey.to);setPickupAt(journey.pickupAt);setReturnAt(journey.returnAt??null);setPassengers(journey.passengers);setLuggage(journey.luggage);setRevision(n=>n+1);
  setStage(journey.from&&journey.to&&bookingTimeReady(journey.pickupAt,minDate)&&returnReady(journey.returnAt??null,journey.pickupAt)?"choices":"route");
 }
 const singleHub=(initialFrom??initialTo);
 const selectedHubSide=singleHub&&!!from&&from.label===singleHub.label&&!to?"from":singleHub&&!!to&&to.label===singleHub.label&&!from?"to":null;
 function switchHub(){if(selectedHubSide==="from"){setFrom(null);setTo(singleHub);}else if(selectedHubSide==="to"){setTo(null);setFrom(singleHub);}else return;setRevision(n=>n+1);}
 const index=selection||ordering?2:stage==="route"?0:1;
 return <main className="mx-auto grid w-full max-w-5xl min-w-0 grid-cols-1 gap-8 px-5 pb-12 pt-4 sm:pt-8">
  <header className="grid gap-6"><div><h1 ref={routeHeading} tabIndex={-1} className="text-[clamp(2.25rem,6vw,3.5rem)] leading-[1.05]">{ordering?"Votre réservation":selection?"Votre demande":"Où allez-vous ?"}</h1>
    <p className="mt-2 text-muted">Le prix s’affiche avant de réserver.</p></div>
  <ol aria-label="Étapes de la réservation" className="grid max-w-xl grid-cols-3 gap-2">
   {["Trajet","Prix","Réservation"].map((label,i)=><li key={label} aria-current={i===index?"step":undefined} className="grid gap-2"><span className={`h-1.5 rounded-full motion-safe:transition-colors motion-safe:duration-200 ${i<=index?"bg-brand":"bg-line"}`} aria-hidden="true"/><span className={`flex items-baseline gap-1.5 text-sm ${i===index?"font-semibold text-ink":"text-muted"}`}><span aria-hidden="true" className="tabular-nums">{i+1}.</span>{label}</span></li>)}
  </ol></header>
  {access==="unavailable"?<section role="alert" aria-busy={refreshing} className="grid gap-3 rounded-3xl border border-line bg-raised p-5"><h2 className="text-xl font-bold">Réservation momentanément indisponible</h2><p className="text-sm text-muted">Nous n’avons pas pu charger votre compte ou la liste des chauffeurs. Rien n’a été envoyé. Vous pouvez réessayer sans perdre votre trajet sur cette page.</p><button type="button" disabled={refreshing} onClick={retryAccess} className={btn.primary+" justify-self-start"}>{refreshing?"Vérification en cours…":"Réessayer maintenant"}</button><Link href="/passager" className="inline-flex min-h-12 items-center font-semibold text-brand underline">Revenir à mon espace</Link></section>:
   access==="unverified"?<section className="rounded-3xl border border-line bg-raised p-5"><h2 className="text-xl font-bold">Confirmez votre compte</h2><p className="mt-2 text-sm text-muted">Vérifiez votre adresse e-mail ou téléphone avant de réserver depuis votre compte.</p><Link href="/passager" className="mt-3 inline-flex min-h-12 items-center font-semibold text-brand underline">Vérifier mon compte</Link></section>:
   selection?<section className="mx-auto grid w-full max-w-xl min-w-0 gap-4">
     <div className="border-b border-line pb-4"><p className="text-sm text-muted">{selection.accountBooking?"Votre chauffeur habituel":"Chauffeur choisi"}</p><h2 className="text-2xl">{selection.company}</h2><p className="mt-1 text-sm text-muted">Rien n’est encore envoyé.</p></div>
     <RequestForm embedded slug={selection.slug} seats={selection.seats} vehicle={selection.vehicle} options={selection.options} pilot={pilot} accountBooking={selection.accountBooking} historyBooking={selection.historyBooking} initialContact={selection.contact} initialFrom={from} initialTo={to} initialPickupAt={pickupAt} initialReturnAt={returnAt} initialPassengers={passengers} initialLuggage={luggage} onChangeDriver={selection.accountBooking?undefined:changeDriver}/>
   </section>:
   <div className="grid min-w-0 grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
    {ordering&&directQuote&&rideNow?<OrderForm ride={rideNow} quote={directQuote} onBack={()=>setOrdering(false)}/>:stage==="route"?<section aria-label="Votre trajet" className="grid min-w-0 grid-cols-1 gap-6">
     {selectedHubSide&&<button type="button" onClick={switchHub} className={btn.secondary}>{selectedHubSide==="from"?"Je souhaite aller vers ce lieu":"Je souhaite partir de ce lieu"}</button>}
     <VoiceTrip onReady={applyVoice} onOpen={setTalking} saved={saved??undefined}/>
     {!talking&&<>
     <RouteAddressFields from={from} to={to} onFrom={setFrom} onTo={setTo} onSwap={reverse} revision={revision} disabled={false} saved={saved??undefined}/>
     {saved&&!saved.length&&<Link href="/passager/adresses" className={btn.quiet+" -mt-4 justify-self-start"}>Enregistrer mon domicile et mon travail</Link>}
     <label className="grid gap-1.5"><span className="text-sm font-medium text-muted">Date et heure de prise en charge</span><input type="datetime-local" value={pickupAt} min={minDate} aria-invalid={invalidPickup||undefined} onChange={e=>setPickupAt(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base"/><span className="text-xs text-muted">{invalidPickup?"Cette date ou heure n’existe pas à Paris. Choisissez une autre heure.":"Heure de Paris, au moins une heure à l’avance."}</span></label>
     <ReturnField value={returnAt} pickupAt={pickupAt} min={minDate} autoFocus={askReturn} onChange={v=>{setReturnAt(v);setAskReturn(v==="");}}/>
     <div className="grid grid-cols-2 gap-3"><Stepper label="Passagers" value={passengers} min={1} max={8} onChange={setPassengers}/><Stepper label="Bagages" value={luggage} min={0} max={10} onChange={setLuggage}/></div>
     <button type="button" disabled={!ready} onClick={showChoices} className={btn.primary+" min-h-14 text-lg"}>Voir le prix</button>
     {!ready&&<p className="-mt-3 text-sm text-muted">{from&&to&&validPickup?"Indiquez l’heure du retour, ou retirez le retour.":"Renseignez les deux adresses et une date valide pour continuer."}</p>}
     </>}
    </section>:<section className="grid min-w-0 grid-cols-1 gap-5">
     <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 ref={heading} tabIndex={-1} className="text-2xl">{linked?"Votre chauffeur habituel":directQuote?"Votre prix":"Choisir votre chauffeur"}</h2><p className="mt-1 text-sm text-muted">{returnAt?"Prix de l’aller et du retour ensemble, sans option.":"Prix de votre trajet, sans option."} Il est vérifié une dernière fois avant l’envoi.</p></div><button type="button" disabled={busy} onClick={()=>{setStage("route");requestAnimationFrame(()=>routeHeading.current?.focus());}} className={btn.quiet}>Modifier le trajet</button></div>
     {directQuote&&<section aria-labelledby="confirmee" className="grid gap-5 rounded-2xl bg-deep p-5 text-sand sm:p-7">
       <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><h3 id="confirmee" className="text-2xl">Confirmation immédiate disponible</h3><p className="font-display text-4xl font-medium tabular-nums">{formatEuros(directQuote.totalCents)}</p></div>
       <p className="text-mist">{returnAt?"Après validation, Relais VTC confirme vos deux trajets et les propose aux chauffeurs les plus proches. Pour chacun, vous recevez le nom, le téléphone et la voiture du chauffeur dès qu’il est désigné.":"Après validation, Relais VTC confirme votre course et la propose aux chauffeurs les plus proches. Vous recevez le nom, le téléphone et la voiture de votre chauffeur dès qu’il est désigné."}{directQuote.van?" Prix pour un van.":""}</p>
       <button type="button" onClick={()=>{setOrdering(true);window.scrollTo(0,0);}} className="min-h-14 rounded-xl bg-mint px-5 text-lg font-semibold text-deep">{returnAt?"Réserver l’aller-retour":"Réserver cette course"}</button>
     </section>}
     {offer&&!offer.ok&&offer.reason==="soon"&&<p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Pour ce trajet, la confirmation immédiate est possible au moins {offer.hours} heures avant le départ.{filtered.length>0?" Pour partir plus tôt, choisissez un chauffeur ci-dessous.":" Choisissez une heure plus éloignée."}</p>}
     {directQuote&&filtered.length>0&&<h3 className="mt-4 text-xl">Ou choisissez votre chauffeur</h3>}
     {!linked&&(choices?.length??0)>0&&<div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm font-semibold">Ville du chauffeur<input maxLength={70} value={city} onChange={e=>{setCity(e.target.value);setLimit(COMPARISON_PAGE_SIZE);setCompared(null);}} placeholder="Toutes les villes" className="min-h-12 w-full rounded-xl border border-line bg-raised px-3"/></label><label className="grid gap-1 text-sm font-semibold">Catégorie<select value={category} onChange={e=>{setCategory(e.target.value);setLimit(COMPARISON_PAGE_SIZE);setCompared(null);}} className="min-h-12 w-full rounded-xl border border-line bg-raised px-3"><option value="">Tous les véhicules</option>{categories.map(c=><option key={c} value={c}>{labels[c]??c}</option>)}</select></label></div>}
     {!(directQuote&&filtered.length===0)&&<p aria-live="polite" className="text-sm font-semibold text-muted">{filtered.length} chauffeur{filtered.length!==1?"s":""} correspondant{filtered.length!==1?"s":""} aux critères{comparing?", calcul des prix…":""}</p>}
     {fresh&&<p ref={comparisonStatus} tabIndex={-1} role="status" className="rounded-xl border border-line bg-raised px-4 py-3 text-sm text-muted">Prix calculés pour {pricedCount} sur {visible.length} chauffeurs affichés. Les tarifs connus sont classés du moins cher au plus cher.{comparing?" Calcul en cours…":""}{filtered.length>visible.length?" Affichez les suivants pour comparer leurs tarifs.":""}</p>}
     {errors.length>0&&<div className="grid gap-2 rounded-xl bg-accent-soft p-3 text-sm"><p role="status">{errors[0]}</p><button type="button" disabled={comparing||busy} onClick={retryComparison} className={btn.secondary+" justify-self-start"}>Relancer les prix non calculés</button><p className="text-muted">Les prix déjà obtenus sont conservés.</p></div>}
     {linked&&<p className="rounded-xl bg-brand-soft p-3 text-sm text-brand">À l’étape suivante, vous pourrez demander votre chauffeur ou l’un de ses collègues. Il reste votre chauffeur habituel.</p>}
     {error&&<p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm font-semibold">{error}</p>}
     {filtered.length===0?directQuote?null:<div className="rounded-2xl bg-surface p-4"><p className="font-bold">{linked?"Votre chauffeur n’est pas réservable en ligne pour ce trajet.":"Aucun chauffeur ne correspond à ces critères."}</p><p className="mt-1 text-sm text-muted">{linked?"Contactez-le, ou modifiez le nombre de passagers.":"Élargissez la ville ou la catégorie, ou ajustez le nombre de passagers."}</p></div>:
     <ul className={group}>{ordered.map(d=><li key={d.slug} className="grid min-w-0 gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
       <div className="min-w-0"><strong className="block break-words font-display text-xl font-medium">{d.company}</strong><p className="mt-0.5 text-muted">{[d.vehicle, d.category?labels[d.category]??d.category:null].filter(Boolean).join(", ")||"Véhicule à confirmer"}</p><p className="text-sm text-muted">{d.city??"Ville à confirmer"}, {d.seats===null?"capacité à confirmer":`${d.seats} passagers maximum`}</p></div>
       <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:items-center"><PriceCell price={prices[d.slug]} comparing={comparing&&pending.includes(d.slug)} estimated={estimatedSlugs.has(d.slug)} minimumCents={d.minimumCents} both={!!returnAt}/>
       <button type="button" disabled={busy||"unavailable" in (prices[d.slug]??{})} aria-label={`Choisir ${d.company} pour ce trajet`} onClick={()=>void choose(d)} className={btn.primary}>{busy?"Vérification…":"Choisir"}</button></div>
      </li>)}</ul>}
      {filtered.length>limit&&<button type="button" disabled={busy||comparing} onClick={()=>setLimit(n=>n+COMPARISON_PAGE_SIZE)} className={btn.secondary}>{comparing?"Calcul des prix…":`Afficher ${Math.min(COMPARISON_PAGE_SIZE,filtered.length-limit)} chauffeur${filtered.length-limit!==1?"s":""} de plus`}</button>}
    </section>}
    <aside className="grid min-w-0 grid-cols-1 gap-8 lg:sticky lg:top-24">
      <section aria-labelledby="recap" className={`rounded-2xl border border-line bg-raised p-5 sm:p-6 ${from||to?"":"max-lg:hidden"}`}><h2 id="recap" className="mb-5 text-lg">Votre réservation</h2>
       <RouteLine from={from?.label??"Départ à renseigner"} to={to?.label??"Arrivée à renseigner"}/>
<p className="mt-5 border-t border-hairline pt-4 text-sm text-muted">{pickupAt?`${returnAt===null?"":"Aller : "}${localDateLabel(pickupAt)}`:"Date à définir"}, {passengers} passager{passengers>1?"s":""}, {luggage} bagage{luggage>1?"s":""}</p>
       {returnAt!==null&&<p className="mt-1 text-sm text-muted">Retour : {returnAt?localDateLabel(returnAt):"heure à donner"}</p>}
      </section>
      {!linked&&pilot&&<section aria-labelledby="compte"><h2 id="compte" className="text-lg">Votre compte passager</h2><p className="mt-1.5 text-sm text-muted">{account.kind==="account"?"Vous retrouvez ici les demandes faites depuis votre compte. Avec l’invitation d’un chauffeur, il devient votre chauffeur habituel.":account.kind==="unlinked"?"Utilisez l’invitation de votre chauffeur pour garder l’historique de vos demandes. Sans elle, votre demande part comme si vous n’aviez pas de compte.":"Vous pouvez réserver sans compte. Connectez-vous pour enregistrer vos adresses et retrouver vos trajets."}</p><Link href="/passager" className={btn.quiet}>Accéder à mon compte</Link></section>}
      <p className="text-sm text-muted">{directQuote?"Vous pouvez aussi choisir vous-même votre chauffeur. S’il est libre, il est confirmé dès l’envoi ; sinon, il vous répond.":"Si le chauffeur est libre, votre course est confirmée dès l’envoi. Sinon, il vous répond."} Aucun paiement n’est demandé à cette étape.</p>
      <SpaceSwitch label="Je suis chauffeur"/>
    </aside>
   </div>}
 </main>;
}
